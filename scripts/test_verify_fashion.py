#!/usr/bin/env python3
"""
Programmatic test suite for verify_fashion.py
Tests both analysis and verification modes with various scenarios
"""
import sys
import json
import subprocess
import time
import base64
from pathlib import Path
from PIL import Image
from io import BytesIO

# Add server directory to path
sys.path.insert(0, str(Path(__file__).parent.parent / 'server'))

# Test image URLs (using publicly available test images)
TEST_IMAGE_URLS = {
    'white_shirt': 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400',
    'blue_jeans': 'https://images.unsplash.com/photo-1542272604-787c12555396?w=400',
    'black_leather': 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400',
}

def create_test_image_data_url(color='white'):
    """Create a simple test image as data URL"""
    # Create a simple colored image
    img = Image.new('RGB', (200, 200), color=color)
    buffer = BytesIO()
    img.save(buffer, format='JPEG')
    img_bytes = buffer.getvalue()
    img_base64 = base64.b64encode(img_bytes).decode('utf-8')
    return f'data:image/jpeg;base64,{img_base64}'

def run_verify_fashion(input_data, timeout=60):
    """Run verify_fashion.py with given input data"""
    script_path = Path(__file__).parent.parent / 'server' / 'verify_fashion.py'
    
    try:
        start_time = time.time()
        result = subprocess.run(
            [sys.executable, str(script_path)],
            input=json.dumps(input_data),
            capture_output=True,
            text=True,
            timeout=timeout
        )
        elapsed = time.time() - start_time
        
        if result.returncode != 0:
            return {
                'success': False,
                'error': result.stderr,
                'stdout': result.stdout,
                'elapsed': elapsed
            }
        
        try:
            output = json.loads(result.stdout)
            return {
                'success': True,
                'result': output,
                'elapsed': elapsed,
                'stderr': result.stderr
            }
        except json.JSONDecodeError as e:
            return {
                'success': False,
                'error': f'Invalid JSON output: {e}',
                'stdout': result.stdout,
                'stderr': result.stderr,
                'elapsed': elapsed
            }
    except subprocess.TimeoutExpired:
        return {
            'success': False,
            'error': f'Timeout after {timeout} seconds',
            'elapsed': timeout
        }
    except Exception as e:
        return {
            'success': False,
            'error': str(e),
            'elapsed': 0
        }

def test_analysis_mode():
    """Test analysis mode (detect color, material, category)"""
    print("\n" + "="*60)
    print("TESTING ANALYSIS MODE")
    print("="*60)
    
    tests = [
        {
            'name': 'Analysis with HTTP URL',
            'input': {
                'imageUrl': TEST_IMAGE_URLS['white_shirt'],
                'mode': 'analyze',
                'category': 'clothing'
            },
            'expected_fields': ['detected_color', 'detected_material', 'detected_category']
        },
        {
            'name': 'Analysis with Data URL',
            'input': {
                'imageUrl': create_test_image_data_url('white'),
                'mode': 'analyze',
                'category': 'clothing'
            },
            'expected_fields': ['detected_color', 'detected_material', 'detected_category']
        }
    ]
    
    passed = 0
    failed = 0
    
    for test in tests:
        print(f"\n📋 Test: {test['name']}")
        result = run_verify_fashion(test['input'], timeout=30)
        
        if result['success']:
            # Check expected fields
            missing_fields = [f for f in test['expected_fields'] if f not in result['result']]
            if missing_fields:
                print(f"  ❌ FAILED: Missing fields: {missing_fields}")
                print(f"     Result: {result['result']}")
                failed += 1
            else:
                print(f"  ✅ PASSED: {result['elapsed']:.2f}s")
                print(f"     Color: {result['result'].get('detected_color')}")
                print(f"     Material: {result['result'].get('detected_material')}")
                print(f"     Category: {result['result'].get('detected_category')}")
                passed += 1
        else:
            print(f"  ❌ FAILED: {result.get('error', 'Unknown error')}")
            if result.get('stderr'):
                print(f"     Stderr: {result['stderr'][:200]}")
            failed += 1
    
    return passed, failed

def test_verification_mode():
    """Test verification mode (color and material matching)"""
    print("\n" + "="*60)
    print("TESTING VERIFICATION MODE")
    print("="*60)
    
    tests = [
        {
            'name': 'Color verification - matching',
            'input': {
                'imageUrl': TEST_IMAGE_URLS['white_shirt'],
                'mode': 'verify',
                'color': 'white',
                'category': 'clothing'
            },
            'expected': {'color_match': True}
        },
        {
            'name': 'Color verification - non-matching',
            'input': {
                'imageUrl': TEST_IMAGE_URLS['white_shirt'],
                'mode': 'verify',
                'color': 'black',
                'category': 'clothing'
            },
            'expected': {'color_match': False}
        },
        {
            'name': 'Material verification - cotton',
            'input': {
                'imageUrl': TEST_IMAGE_URLS['white_shirt'],
                'mode': 'verify',
                'material': 'cotton',
                'category': 'clothing'
            },
            'expected_fields': ['material_match']
        },
        {
            'name': 'Combined color + material verification',
            'input': {
                'imageUrl': TEST_IMAGE_URLS['white_shirt'],
                'mode': 'verify',
                'color': 'white',
                'material': 'cotton',
                'category': 'clothing'
            },
            'expected_fields': ['color_match', 'material_match']
        }
    ]
    
    passed = 0
    failed = 0
    
    for test in tests:
        print(f"\n📋 Test: {test['name']}")
        result = run_verify_fashion(test['input'], timeout=45)
        
        if result['success']:
            # Check expected values if provided
            if 'expected' in test:
                matches = all(
                    result['result'].get(k) == v 
                    for k, v in test['expected'].items()
                )
                if not matches:
                    print(f"  ❌ FAILED: Expected {test['expected']}, got {result['result']}")
                    failed += 1
                    continue
            
            # Check expected fields
            if 'expected_fields' in test:
                missing_fields = [f for f in test['expected_fields'] if f not in result['result']]
                if missing_fields:
                    print(f"  ❌ FAILED: Missing fields: {missing_fields}")
                    failed += 1
                    continue
            
            print(f"  ✅ PASSED: {result['elapsed']:.2f}s")
            if 'color_match' in result['result']:
                print(f"     Color match: {result['result']['color_match']}")
            if 'material_match' in result['result']:
                print(f"     Material match: {result['result']['material_match']}")
            passed += 1
        else:
            print(f"  ❌ FAILED: {result.get('error', 'Unknown error')}")
            if result.get('stderr'):
                print(f"     Stderr: {result['stderr'][:200]}")
            failed += 1
    
    return passed, failed

def test_error_handling():
    """Test error handling"""
    print("\n" + "="*60)
    print("TESTING ERROR HANDLING")
    print("="*60)
    
    tests = [
        {
            'name': 'Missing imageUrl',
            'input': {
                'mode': 'analyze'
            },
            'should_fail': True
        },
        {
            'name': 'Invalid image URL',
            'input': {
                'imageUrl': 'https://invalid-url-that-does-not-exist.com/image.jpg',
                'mode': 'analyze'
            },
            'should_fail': True
        },
        {
            'name': 'Malformed data URL',
            'input': {
                'imageUrl': 'data:image/jpeg;base64,invalid-base64!!!',
                'mode': 'analyze'
            },
            'should_fail': True
        }
    ]
    
    passed = 0
    failed = 0
    
    for test in tests:
        print(f"\n📋 Test: {test['name']}")
        result = run_verify_fashion(test['input'], timeout=10)
        
        if test['should_fail']:
            if not result['success']:
                print(f"  ✅ PASSED: Correctly failed as expected")
                passed += 1
            else:
                print(f"  ❌ FAILED: Should have failed but succeeded")
                failed += 1
        else:
            if result['success']:
                print(f"  ✅ PASSED: Succeeded as expected")
                passed += 1
            else:
                print(f"  ❌ FAILED: Should have succeeded but failed: {result.get('error')}")
                failed += 1
    
    return passed, failed

def main():
    """Run all tests"""
    print("="*60)
    print("VERIFY_FASHION.PY TEST SUITE")
    print("="*60)
    
    total_passed = 0
    total_failed = 0
    
    # Test analysis mode
    passed, failed = test_analysis_mode()
    total_passed += passed
    total_failed += failed
    
    # Test verification mode
    passed, failed = test_verification_mode()
    total_passed += passed
    total_failed += failed
    
    # Test error handling
    passed, failed = test_error_handling()
    total_passed += passed
    total_failed += failed
    
    # Summary
    print("\n" + "="*60)
    print("TEST SUMMARY")
    print("="*60)
    print(f"✅ Passed: {total_passed}")
    print(f"❌ Failed: {total_failed}")
    print(f"Total: {total_passed + total_failed}")
    
    if total_failed == 0:
        print("\n🎉 All tests passed!")
        return 0
    else:
        print(f"\n⚠️  {total_failed} test(s) failed")
        return 1

if __name__ == '__main__':
    sys.exit(main())

