#!/usr/bin/env python3
import sys
import base64
from io import BytesIO
from rembg import remove
from PIL import Image

def remove_background(base64_image):
    """Remove background from base64 encoded image and return base64 result"""
    try:
        # Decode base64 to bytes
        image_data = base64.b64decode(base64_image)
        
        # Remove background
        output_data = remove(image_data)
        
        # Convert to base64
        output_base64 = base64.b64encode(output_data).decode('utf-8')
        
        return output_base64
    except Exception as e:
        print(f"Error: {str(e)}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    # Read base64 image from stdin
    input_base64 = sys.stdin.read().strip()
    
    # Remove background
    result = remove_background(input_base64)
    
    # Output result to stdout
    print(result)
