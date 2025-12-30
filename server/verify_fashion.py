import sys
import json
import base64
import numpy as np
import cv2
import requests
from PIL import Image
from io import BytesIO
from sklearn.cluster import KMeans
import os

# Suppress warnings during import and execution
import warnings
warnings.filterwarnings('ignore', category=UserWarning, module='transformers')
warnings.filterwarnings('ignore', message='.*slow image processor.*')
warnings.filterwarnings('ignore', message='.*use_fast.*')

# Set logging level for transformers/torch to reduce noise
os.environ['TRANSFORMERS_VERBOSITY'] = 'error'
os.environ['TOKENIZERS_PARALLELISM'] = 'false'

# Import FashionCLIP with multiple fallback strategies
FashionCLIP = None
import_error = None

try:
    # Primary: Try the documented import path
    from fashion_clip.fashion_clip import FashionCLIP
except ImportError as e1:
    import_error = str(e1)
    try:
        # Fallback 1: Try from model submodule
        from fashion_clip.model import FashionCLIP
    except ImportError as e2:
        try:
            # Fallback 2: Try direct import
            from fashion_clip import FashionCLIP
        except ImportError as e3:
            try:
                # Fallback 3: Try importing the module and accessing the class
                import fashion_clip
                FashionCLIP = getattr(fashion_clip, 'FashionCLIP', None)
                if FashionCLIP is None:
                    # Try accessing via fashion_clip submodule
                    fashion_clip_sub = getattr(fashion_clip, 'fashion_clip', None)
                    if fashion_clip_sub:
                        FashionCLIP = getattr(fashion_clip_sub, 'FashionCLIP', None)
            except (ImportError, AttributeError) as e4:
                import_error = f"All import attempts failed. Last error: {e4}"

if FashionCLIP is None:
    error_msg = f"Could not import FashionCLIP from fashion_clip package. {import_error or 'Unknown error'}"
    print(json.dumps({"error": error_msg}), file=sys.stderr)
    sys.exit(1)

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

def load_image_from_url_or_data(img_url: str) -> Image.Image:
    """Load image from either HTTP URL or data URL"""
    if img_url.startswith('data:'):
        # Handle data URL: data:image/jpeg;base64,<base64_data>
        # Split on first comma (header separator)
        if ',' not in img_url:
            raise ValueError("Invalid data URL format: missing comma separator")
        header, encoded = img_url.split(',', 1)
        # Validate it's a base64 data URL
        if ';base64' not in header:
            raise ValueError(f"Unsupported data URL format (expected base64): {header[:50]}")
        try:
            image_data = base64.b64decode(encoded)
        except Exception as e:
            raise ValueError(f"Failed to decode base64 data: {e}")
        return Image.open(BytesIO(image_data))
    else:
        # Handle regular HTTP URL
        response = requests.get(img_url, timeout=10)
        response.raise_for_status()
        return Image.open(BytesIO(response.content))

def verify():
    try:
        # Read input from stdin to avoid E2BIG errors with long URLs
        input_data = sys.stdin.read()
        if not input_data:
            print(json.dumps({"error": "No input data provided"}), file=sys.stderr)
            sys.exit(1)

        try:
            data = json.loads(input_data)
        except json.JSONDecodeError as e:
            print(json.dumps({"error": f"Invalid JSON input: {e}"}), file=sys.stderr)
            sys.exit(1)
        img_url = data.get('imageUrl')
        target_color = data.get('color')
        target_material = data.get('material')
        category = data.get('category', 'clothing')
        product_title = data.get('productTitle', '')
        mode = data.get('mode', 'verify') # 'verify' or 'analyze'

        if not img_url:
            print(json.dumps({"error": "No imageUrl provided"}), file=sys.stderr)
            sys.exit(1)

        # Load image from URL or data URL
        try:
            img = load_image_from_url_or_data(img_url)
        except Exception as e:
            print(json.dumps({"error": f"Failed to load image: {e}"}), file=sys.stderr)
            sys.exit(1)
        
        if mode == 'analyze':
            # Analysis mode for "Add Item" feature
            # 1. Detect dominant color
            print("Step 1: Detecting dominant color...", file=sys.stderr)
            dom_rgb = get_dominant_color(img)
            
            # Find closest color name
            best_color = "unknown"
            min_dist = float('inf')
            for name, rgb in COLOR_MAP.items():
                dist = np.sqrt(np.sum((np.array(dom_rgb) - np.array(rgb))**2))
                if dist < min_dist:
                    min_dist = dist
                    best_color = name
            
            print(f"Step 2: Initializing Fashion-CLIP model...", file=sys.stderr)
            # 2. Detect material & category (Fashion-CLIP)
            try:
                fclip = FashionCLIP('fashion-clip')
                print("Step 3: Model loaded, encoding image...", file=sys.stderr)
            except Exception as e:
                error_msg = f"Failed to initialize FashionCLIP: {e}"
                print(json.dumps({"error": error_msg}), file=sys.stderr)
                sys.exit(1)
            
            material_candidates = ["cotton", "linen", "leather", "silk", "wool", "polyester", "denim", "mesh", "suede", "knit"]
            category_candidates = ["Tops", "Bottoms", "Shoes", "Outerwear", "Accessories", "Dresses"]
            
            # Combine all candidates for a single encoding pass if possible, or do separately
            mat_prompts = [f"a photo of {m} clothing" for m in material_candidates]
            cat_prompts = [f"a photo of {c}" for c in category_candidates]
            
            try:
                print("Step 4: Encoding image...", file=sys.stderr)
                image_embeddings = fclip.encode_images([img], batch_size=1)
                image_embeddings = image_embeddings / np.linalg.norm(image_embeddings, axis=1, keepdims=True)
                
                # Material detection
                print("Step 5: Detecting material...", file=sys.stderr)
                mat_embeddings = fclip.encode_text(mat_prompts, batch_size=len(mat_prompts))
                mat_embeddings = mat_embeddings / np.linalg.norm(mat_embeddings, axis=1, keepdims=True)
                mat_similarities = (image_embeddings @ mat_embeddings.T).flatten()
                best_mat_idx = np.argmax(mat_similarities)
                
                # Category detection
                print("Step 6: Detecting category...", file=sys.stderr)
                cat_embeddings = fclip.encode_text(cat_prompts, batch_size=len(cat_prompts))
                cat_embeddings = cat_embeddings / np.linalg.norm(cat_embeddings, axis=1, keepdims=True)
                cat_similarities = (image_embeddings @ cat_embeddings.T).flatten()
                best_cat_idx = np.argmax(cat_similarities)
                
                print("Step 7: Analysis complete!", file=sys.stderr)
            except Exception as e:
                import traceback
                error_details = f"Failed to encode with FashionCLIP: {e}\n{traceback.format_exc()}"
                print(json.dumps({"error": error_details}), file=sys.stderr)
                sys.exit(1)
            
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
            results["color_match"] = bool(distance < 130)
            results["details"]["color_distance"] = float(distance)

        # 2. Material Verification (Fashion-CLIP)
        if target_material:
            # Initialize Fashion-CLIP (weights should be pre-cached)
            print(f"Initializing Fashion-CLIP for material verification...", file=sys.stderr)
            try:
                fclip = FashionCLIP('fashion-clip')
                print("Model loaded, encoding...", file=sys.stderr)
            except Exception as e:
                import traceback
                error_details = f"Failed to initialize FashionCLIP: {e}\n{traceback.format_exc()}"
                print(json.dumps({"error": error_details}), file=sys.stderr)
                sys.exit(1)
            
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

            try:
                image_embeddings = fclip.encode_images([img], batch_size=1)
                text_embeddings = fclip.encode_text(candidates, batch_size=len(candidates))
                
                # Normalize and calculate cosine similarity
                image_embeddings = image_embeddings / np.linalg.norm(image_embeddings, axis=1, keepdims=True)
                text_embeddings = text_embeddings / np.linalg.norm(text_embeddings, axis=1, keepdims=True)
                similarities = (image_embeddings @ text_embeddings.T).flatten()
                
                # Check if the target material (index 0) has the highest similarity
                best_match_idx = np.argmax(similarities)
                results["material_match"] = bool(best_match_idx == 0)
                results["details"]["material_similarities"] = similarities.tolist()
                results["details"]["best_match"] = candidates[best_match_idx]
                print(f"Material verification complete: match={results['material_match']}", file=sys.stderr)
            except Exception as e:
                import traceback
                error_details = f"Failed to encode with FashionCLIP: {e}\n{traceback.format_exc()}"
                print(json.dumps({"error": error_details}), file=sys.stderr)
                sys.exit(1)

        print(json.dumps(results))

    except Exception as e:
        import traceback
        error_details = {
            "error": str(e),
            "traceback": traceback.format_exc()
        }
        print(json.dumps(error_details), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    verify()

