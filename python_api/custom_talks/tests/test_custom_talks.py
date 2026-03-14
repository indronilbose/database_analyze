# import requests
# import os

# # Base URL for the Python API
# BASE_URL = "http://127.0.0.1:5006"

# def test_upload_and_chat():
#     print("--- Testing Custom Talks Upload ---")
    
#     # Create a dummy text file to test upload (Excel/PDF would be better but this is a quick check)
#     with open("test.txt", "w") as f:
#         f.write("The secret code is Antigravity-2026. This project is about CXO Nexus.")
    
#     files = {
#         'file_0': ('test.txt', open('test.txt', 'rb'), 'text/plain')
#     }
#     data = {
#         'user_id': 'test_user_123',
#         'chat_id': 'test_chat_456'
#     }
    
#     response = requests.post(f"{BASE_URL}/custom_talks/upload", data=data, files=files)
#     print(f"Upload Status: {response.status_code}")
#     print(f"Upload Response: {response.json()}")
    
#     if response.status_code == 200:
#         print("\n--- Testing Custom Talks Chat ---")
#         chat_data = {
#             'user_id': 'test_user_123',
#             'chat_id': 'test_chat_456',
#             'question': "What is the secret code mentioned in the file?"
#         }
#         chat_response = requests.post(f"{BASE_URL}/custom_talks/chat", json=chat_data)
#         print(f"Chat Status: {chat_response.status_code}")
#         print(f"Chat Response: {chat_response.json()}")

# if __name__ == "__main__":
#     # Ensure the server is running on 5006
#     try:
#         test_upload_and_chat()
#     except Exception as e:
#         print(f"Error: {e}")
#     finally:
#         if os.path.exists("test.txt"):
#             os.remove("test.txt")


import requests
import os
from PIL import Image, ImageDraw

# Base URL for the Python API (adjust if your Flask app runs on a different port)
BASE_URL = "http://127.0.0.1:5000"

def create_sample_images():
    # Create sample image 1: Red circle
    img1 = Image.new('RGB', (100, 100), color='white')
    draw1 = ImageDraw.Draw(img1)
    draw1.ellipse((25, 25, 75, 75), fill='red')
    img1.save('test_red_circle.png')

    # Create sample image 2: Blue square
    img2 = Image.new('RGB', (100, 100), color='white')
    draw2 = ImageDraw.Draw(img2)
    draw2.rectangle((25, 25, 75, 75), fill='blue')
    img2.save('test_blue_square.jpg')

    return ['test_red_circle.png', 'test_blue_square.jpg']

def test_upload_and_chat_with_images():
    print("--- Testing Custom Talks Image Upload ---")
    
    # Generate sample images
    image_files = create_sample_images()
    
    # Prepare files for upload (multiple images)
    files = {
        'file_0': (image_files[0], open(image_files[0], 'rb'), 'image/png'),
        'file_1': (image_files[1], open(image_files[1], 'rb'), 'image/jpeg')
    }
    data = {
        'user_id': 'test_user_123',
        'chat_id': 'test_chat_456'
    }
    
    response = requests.post(f"{BASE_URL}/custom_talks/upload", data=data, files=files)
    print(f"Upload Status: {response.status_code}")
    print(f"Upload Response: {response.json()}")
    
    if response.status_code == 200:
        print("\n--- Testing Custom Talks Chat with Images ---")
        chat_data = {
            'user_id': 'test_user_123',
            'chat_id': 'test_chat_456',
            'question': "Describe the shapes and colors in the uploaded images."
        }
        chat_response = requests.post(f"{BASE_URL}/custom_talks/chat", json=chat_data)
        print(f"Chat Status: {chat_response.status_code}")
        print(f"Chat Response: {chat_response.json()}")

if __name__ == "__main__":
    try:
        test_upload_and_chat_with_images()
    except Exception as e:
        print(f"Error: {e}")
    finally:
        # Clean up sample images
        for img in ['test_red_circle.png', 'test_blue_square.jpg']:
            if os.path.exists(img):
                os.remove(img)