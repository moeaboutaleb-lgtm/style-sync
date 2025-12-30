import sys
import json
import numpy as np
import cv2
import requests
from PIL import Image
from io import BytesIO
from sklearn.cluster import KMeans
import os

# Import FashionCLIP with multiple fallback strategies
FashionCLIP = None
try:
    # Primary: Try the documented import path
    from fashion_clip.fashion_clip import FashionCLIP
except ImportError:
    try:
        # Fallback 1: Try from model submodule
        from fashion_clip.model import FashionCLIP
    except ImportError:
        try:
            # Fallback 2: Try direct import
            from fashion_clip import FashionCLIP
        except ImportError:
            try:
                # Fallback 3: Try importing the module and accessing the class
                import fashion_clip
                FashionCLIP = getattr(fashion_clip, 'FashionCLIP', None)
                if FashionCLIP is None:
                    # Try accessing via fashion_clip submodule
                    fashion_clip_sub = getattr(fashion_clip, 'fashion_clip', None)
                    if fashion_clip_sub:
                        FashionCLIP = getattr(fashion_clip_sub, 'FashionCLIP', None)
            except (ImportError, AttributeError) as e:
                raise ImportError(f"Could not import FashionCLIP from fashion_clip package: {e}")

if FashionCLIP is None:
    raise ImportError("Could not import FashionCLIP from fashion_clip package. Please check the package installation.")

# Set logging level for transformers/torch to reduce noise
os.environ['TRANSFORMERS_VERBOSITY'] = 'error'

# Pre-defined color map for CV distance calculation (RGB)
COLOR_MAP = {
    "white": [255, 255, 255], 
    "black": [0, 0, 0], 
    "red": [255, 0, 0],
    "blue": [0, 0, 255], 
    "green": [0, 255, 0], 
    "yellow": [255, 255, 0],
    "orange": [255, 165, 0], 
    "pink": [255, 192, 203], 
    "purple": [128, 0, 128],
    "brown": [165, 42, 42], 
    "gray": [128, 128, 128], 
    "beige": [245, 245, 220],
    "cream": [255, 253, 208], 
    "navy": [0, 0, 128],
    "tan": [210, 180, 140],
    "khaki": [240, 230, 140]
}

def get_dominant_color(image):
    # Convert PIL to OpenCV format (RGB to BGR for CV2, then we'll use RGB)
    img_rgb = np.array(image.convert('RGB'))
    
    # Resize to speed up processing
    height, width = img_rgb.shape[:2]
    new_size = (100, int(100 * height / width))
    img_small = cv2.resize(img_rgb, new_size, interpolation=cv2.INTER_AREA)
    
    # Reshape the image to be a list of pixels
    pixels = img_small.reshape((-1, 3))
    
    # Use K-Means to find the most dominant colors
    # We use 5 clusters to handle shadows and highlights better
    clt = KMeans(n_clusters=5, n_init=10)
    clt.fit(pixels)
    
    # Get the cluster with the most pixels
    counts = np.bincount(clt.labels_)
    dominant_color = clt.cluster_centers_[np.argmax(counts)]
    
    return dominant_color.tolist()

def verify():
    try:
        # Read input from stdin to avoid E2BIG errors with long URLs
        input_data = sys.stdin.read()
        if not input_data:
            print(json.dumps({"error": "No input data provided"}))
            return

        data = json.loads(input_data)
        img_url = data.get('imageUrl')
        target_color = data.get('color')
        target_material = data.get('material')
        category = data.get('category', 'clothing')
        product_title = data.get('productTitle', '')
        mode = data.get('mode', 'verify') # 'verify' or 'analyze'

        if not img_url:
            print(json.dumps({"error": "No imageUrl provided"}))
            return

        # Load image from URL
        response = requests.get(img_url, timeout=10)
        response.raise_for_status()
        img = Image.open(BytesIO(response.content))
        
        if mode == 'analyze':
            # Analysis mode for "Add Item" feature
            # 1. Detect dominant color
            dom_rgb = get_dominant_color(img)
            
            # Find closest color name
            best_color = "unknown"
            min_dist = float('inf')
            for name, rgb in COLOR_MAP.items():
                dist = np.sqrt(np.sum((np.array(dom_rgb) - np.array(rgb))**2))
                if dist < min_dist:
                    min_dist = dist
                    best_color = name
            
            # 2. Detect material & category (Fashion-CLIP)
            fclip = FashionCLIP('fashion-clip')
            
            material_candidates = ["cotton", "linen", "leather", "silk", "wool", "polyester", "denim", "mesh", "suede", "knit"]
            category_candidates = ["Tops", "Bottoms", "Shoes", "Outerwear", "Accessories", "Dresses"]
            
            # Combine all candidates for a single encoding pass if possible, or do separately
            mat_prompts = [f"a photo of {m} clothing" for m in material_candidates]
            cat_prompts = [f"a photo of {c}" for c in category_candidates]
            
            image_embeddings = fclip.encode_images([img], batch_size=1)
            image_embeddings = image_embeddings / np.linalg.norm(image_embeddings, axis=1, keepdims=True)
            
            # Material detection
            mat_embeddings = fclip.encode_text(mat_prompts, batch_size=len(mat_prompts))
            mat_embeddings = mat_embeddings / np.linalg.norm(mat_embeddings, axis=1, keepdims=True)
            mat_similarities = (image_embeddings @ mat_embeddings.T).flatten()
            best_mat_idx = np.argmax(mat_similarities)
            
            # Category detection
            cat_embeddings = fclip.encode_text(cat_prompts, batch_size=len(cat_prompts))
            cat_embeddings = cat_embeddings / np.linalg.norm(cat_embeddings, axis=1, keepdims=True)
            cat_similarities = (image_embeddings @ cat_embeddings.T).flatten()
            best_cat_idx = np.argmax(cat_similarities)
            
            print(json.dumps({
                "detected_color": best_color,
                "detected_material": material_candidates[best_mat_idx],
                "detected_category": category_candidates[best_cat_idx],
                "color_rgb": dom_rgb,
                "material_confidence": float(mat_similarities[best_mat_idx]),
                "category_confidence": float(cat_similarities[best_cat_idx])
            }))
            return

        results = {
            "color_match": True, 
            "material_match": True, 
            "details": {}
        }

        # 1. Color Verification (CV - K-Means)
        if target_color:
            detected_rgb = get_dominant_color(img)
            results["details"]["detected_rgb"] = detected_rgb
            
            # Normalize target color
            t_color = target_color.lower().strip()
            target_rgb = COLOR_MAP.get(t_color, [128, 128, 128])
            
            # Simple Euclidean distance in RGB space
            distance = np.sqrt(np.sum((np.array(detected_rgb) - np.array(target_rgb))**2))
            
            # Threshold for matching (120 is generally safe for wide color categories)
            results["color_match"] = distance < 130
            results["details"]["color_distance"] = float(distance)

        # 2. Material Verification (Fashion-CLIP)
        if target_material:
            # Initialize Fashion-CLIP (weights should be pre-cached)
            fclip = FashionCLIP('fashion-clip')
            
            # Build zero-shot candidates
            # We compare the target material against a generic "something else" 
            # or a common conflicting material mentioned in the plan (like Cotton vs Linen)
            material_lower = target_material.lower()
            
            # Dynamic candidates based on request
            candidates = [
                f"a photo of {material_lower} {category}",
                f"a photo of {category} made of different material",
                f"a photo of synthetic {category}"
            ]
            
            # If requesting Linen, specifically add Cotton as a distractor
            if "linen" in material_lower:
                candidates.append(f"a photo of cotton {category}")
            
            # If requesting Leather, specifically add Fabric/Cotton as a distractor
            if "leather" in material_lower:
                candidates.append(f"a photo of fabric {category}")

            image_embeddings = fclip.encode_images([img], batch_size=1)
            text_embeddings = fclip.encode_text(candidates, batch_size=len(candidates))
            
            # Normalize and calculate cosine similarity
            image_embeddings = image_embeddings / np.linalg.norm(image_embeddings, axis=1, keepdims=True)
            text_embeddings = text_embeddings / np.linalg.norm(text_embeddings, axis=1, keepdims=True)
            similarities = (image_embeddings @ text_embeddings.T).flatten()
            
            # Check if the target material (index 0) has the highest similarity
            best_match_idx = np.argmax(similarities)
            results["material_match"] = best_match_idx == 0
            results["details"]["material_similarities"] = similarities.tolist()
            results["details"]["best_match"] = candidates[best_match_idx]

        print(json.dumps(results))

    except Exception as e:
        print(json.dumps({"error": str(e)}))

if __name__ == "__main__":
    verify()

