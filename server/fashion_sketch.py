import cv2
import numpy as np
from PIL import Image, ImageOps, ImageFilter
import io
import sys
import base64

def remove_background_simple(img):
    """
    Simple background removal for white backgrounds using OpenCV.
    Converts white/near-white pixels to transparent.
    """
    # Convert to gray
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # Threshold to find white background (adjust 240 as needed)
    _, mask = cv2.threshold(gray, 240, 255, cv2.THRESH_BINARY)
    
    # Invert mask (foreground is white, background is black)
    mask_inv = cv2.bitwise_not(mask)
    
    # Refine mask with morphology (remove noise)
    kernel = np.ones((3,3), np.uint8)
    mask_inv = cv2.morphologyEx(mask_inv, cv2.MORPH_OPEN, kernel)
    mask_inv = cv2.morphologyEx(mask_inv, cv2.MORPH_CLOSE, kernel)
    
    # Find largest contour to keep main object only (optional but good)
    contours, _ = cv2.findContours(mask_inv, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if contours:
        c = max(contours, key=cv2.contourArea)
        mask_clean = np.zeros_like(mask_inv)
        cv2.drawContours(mask_clean, [c], -1, 255, -1)
        mask_inv = mask_clean

    # Create RGBA
    b, g, r = cv2.split(img)
    rgba = [b, g, r, mask_inv]
    dst = cv2.merge(rgba, 4)
    
    return dst

def process_fashion_item(image_data):
    try:
        # 1. Load image from bytes
        # Remove header if present
        if ',' in image_data:
            image_data = image_data.split(',')[1]
            
        img_bytes = base64.b64decode(image_data)
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if img is None:
            return None

        # Resize for consistency and speed
        height, width = img.shape[:2]
        max_height = 800
        if height > max_height:
            scale = max_height / height
            img = cv2.resize(img, None, fx=scale, fy=scale)

        # 2. Remove Background
        # Using simple thresholding since rembg is not available
        img_rgba = remove_background_simple(img)
        
        # Extract RGB and Alpha
        img_rgb = img_rgba[:, :, :3]
        alpha = img_rgba[:, :, 3]
        
        # 3. Create "Watercolor Paint" Effect
        # Pyramid Mean Shift Filtering flattens textures
        try:
            painted = cv2.pyrMeanShiftFiltering(img_rgb, sp=15, sr=30)
        except:
            painted = img_rgb # Fallback if mean shift fails (rare)

        # 4. Create "Ink Sketch" Effect
        gray = cv2.cvtColor(painted, cv2.COLOR_BGR2GRAY)
        gray_blur = cv2.medianBlur(gray, 5)
        edges = cv2.adaptiveThreshold(
            gray_blur, 255, 
            cv2.ADAPTIVE_THRESH_MEAN_C, 
            cv2.THRESH_BINARY, 
            blockSize=9, 
            C=7
        )
        edges_rgb = cv2.cvtColor(edges, cv2.COLOR_GRAY2RGB)

        # 5. Composite: Multiply Paint * Ink
        sketch_style = cv2.bitwise_and(painted, edges_rgb)

        # 6. Boost Saturation for "Marker" look
        hsv = cv2.cvtColor(sketch_style, cv2.COLOR_BGR2HSV)
        h, s, v = cv2.split(hsv)
        s = cv2.add(s, 40) # Boost saturation
        v = cv2.add(v, 10) # Boost brightness
        final_hsv = cv2.merge((h, s, v))
        sketch_final = cv2.cvtColor(final_hsv, cv2.COLOR_HSV2BGR)

        # 7. Add White Border (Sticker/Cutout Effect)
        # Dilate alpha channel to create border mask
        border_size = 5
        kernel = np.ones((border_size, border_size), np.uint8)
        alpha_dilated = cv2.dilate(alpha, kernel, iterations=2)
        
        # Create final image with border
        # Where alpha is 0 but alpha_dilated is >0, make it white
        b, g, r = cv2.split(sketch_final)
        
        # Add white border logic
        # Border area: alpha_dilated > 0 AND alpha == 0
        border_mask = cv2.subtract(alpha_dilated, alpha)
        
        # Apply white to border area
        # (Note: b,g,r are reference views, need copy or careful modification)
        b = np.where(border_mask > 0, 255, b)
        g = np.where(border_mask > 0, 255, g)
        r = np.where(border_mask > 0, 255, r)
        
        final_rgba = cv2.merge((b, g, r, alpha_dilated))

        # 8. Encode to Base64
        success, encoded_img = cv2.imencode('.png', final_rgba)
        if success:
            return base64.b64encode(encoded_img).decode('utf-8')
        return None
        
    except Exception as e:
        sys.stderr.write(f"Error: {str(e)}\n")
        return None

if __name__ == "__main__":
    try:
        # Read all stdin
        input_data = sys.stdin.read().strip()
        if input_data:
            result = process_fashion_item(input_data)
            if result:
                print(result)
            else:
                sys.exit(1)
        else:
            sys.exit(1)
    except Exception as e:
        sys.stderr.write(str(e))
        sys.exit(1)

