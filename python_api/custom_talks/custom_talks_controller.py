import os
import io
import json
import datetime
import pandas as pd
import PyPDF2
from pptx import Presentation
from pptx.util import Inches
from flask import jsonify, request
from PIL import Image
import google.generativeai as genai
from pymongo import MongoClient
from dotenv import load_dotenv
from datetime import datetime, timedelta
from utils.gemini_utils import generate_content_with_fallback, parse_json_response
from werkzeug.utils import secure_filename 
import subprocess
import shutil  

load_dotenv()

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
UPLOAD_FOLDER = os.path.join(PROJECT_ROOT, 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Configure Gemini
genai.configure(api_key=os.getenv("GOOGLE_API_KEY_GENAI"))

# MongoDB Setup
MONGO_URL = os.getenv("MONGO_URL")
MONGO_DATABASE = os.getenv("MONGO_DATABASE", "chat_database")
mongo_client = MongoClient(MONGO_URL)
mongo_db = mongo_client[MONGO_DATABASE]
sessions_collection = mongo_db["chat_sessions"]
messages_collection = mongo_db["chat_messages"]
file_metadata_collection = mongo_db["custom_talks_files"]


def save_chat_session_custom(user_id, chat_id, chat_title="Custom Talk"):
    """
    Create or update chat session.
    Uses $setOnInsert so existing sessions are not overwritten unless we explicitly want to.
    """
    sessions_collection.update_one(
        {"chat_id": chat_id},
        {
            "$setOnInsert": {
                "user_id": user_id,
                "chat_id": chat_id,
                "chat_type": "custom_talks",
                "chat_title": chat_title,
                "created_at": datetime.utcnow()
            }
        },
        upsert=True
    )


def extract_text_from_pdf(file_stream):
    """Extract text from PDF file"""
    pdf_reader = PyPDF2.PdfReader(file_stream)
    text = ""
    for page in pdf_reader.pages:
        text += page.extract_text() or "" + "\n"
    return text


def extract_text_from_excel(file_stream):
    """Extract text from Excel file"""
    try:
        df = pd.read_excel(file_stream)
        return df.to_string()
    except Exception as e:
        return f"[Excel extraction failed: {str(e)}]"

def convert_legacy_ppt_to_pptx(file_path):
    """Convert legacy .ppt/.pps to .pptx using LibreOffice headless"""
    output_dir = os.path.dirname(file_path)
    result = subprocess.run(
        ["libreoffice", "--headless", "--convert-to", "pptx", "--outdir", output_dir, file_path],
        capture_output=True, text=True, timeout=30
    )
    base = os.path.splitext(file_path)[0]
    converted_path = base + ".pptx"
    if os.path.exists(converted_path):
        return converted_path
    return None

def extract_text_from_ppt(file_path):
    ext = file_path.lower()

    # Legacy binary formats — use spire.presentation
    if ext.endswith((".ppt", ".pps")):
        try:
            from spire.presentation import Presentation as SpirePresentation
            prs = SpirePresentation()
            prs.LoadFromFile(file_path)
            slides_text = []
            for i in range(prs.Slides.Count):
                slide = prs.Slides[i]
                slide_content = [f"[Slide {i+1}]"]
                for j in range(slide.Shapes.Count):
                    shape = slide.Shapes[j]
                    if hasattr(shape, "TextFrame") and shape.TextFrame is not None:
                        try:
                            tf = shape.TextFrame
                            for p in range(tf.Paragraphs.Count):
                                para_text = tf.Paragraphs[p].Text.strip()
                                if para_text:
                                    slide_content.append(para_text)
                        except Exception:
                            try:
                                text = shape.TextFrame.Text.strip()
                                if text:
                                    slide_content.append(text)
                            except Exception:
                                pass
                slides_text.append("\n".join(slide_content))
            prs.Dispose()
            return "\n\n".join(slides_text)
        except Exception as e:
            print(f"PPT EXTRACTION FAILED for {file_path}: {e}")
            return None

    # Modern XML formats (.pptx, .ppsx, .potx) — python-pptx
    try:
        from pptx import Presentation
        prs = Presentation(file_path)
        slides_text = []

        for slide_num, slide in enumerate(prs.slides, start=1):
            slide_content = [f"[Slide {slide_num}]"]
            shapes_to_process = list(slide.shapes)

            while shapes_to_process:
                shape = shapes_to_process.pop(0)
                if shape.shape_type == 6:
                    shapes_to_process.extend(shape.shapes)
                    continue
                if shape.has_text_frame:
                    for para in shape.text_frame.paragraphs:
                        line = para.text.strip()
                        if line:
                            slide_content.append(line)
                if shape.has_table:
                    for row in shape.table.rows:
                        row_text = " | ".join(
                            cell.text.strip() for cell in row.cells if cell.text.strip()
                        )
                        if row_text:
                            slide_content.append(row_text)

            # ✅ Fixed None check from earlier bug
            if slide.has_notes_slide:
                notes_tf = slide.notes_slide.notes_text_frame
                if notes_tf is not None:
                    notes_text = notes_tf.text.strip()
                    if notes_text:
                        slide_content.append(f"[Notes]: {notes_text}")

            slides_text.append("\n".join(slide_content))

        return "\n\n".join(slides_text)

    except Exception as e:
        print(f"PPT EXTRACTION FAILED for {file_path}: {e}")
        return None

def upload_file_controller(form_data, files):
    """Handle file upload and initial processing"""
    try:
        user_id = form_data.get("user_id")
        chat_id = form_data.get("chat_id")

        if not user_id or not chat_id:
            return jsonify({
                "status": False,
                "error": "user_id and chat_id are required"
            }), 400

        # Create chat session if it doesn't exist
        save_chat_session_custom(user_id, chat_id)

        if not files:
            return jsonify({
                "status": False,
                "error": "No files uploaded"
            }), 400

        uploaded_files_info = []

        # Deactivate all previously active files for this chat
        file_metadata_collection.update_many(
            {"chat_id": chat_id, "active": True},
            {"$set": {"active": False, "deactivated_at": datetime.utcnow()}}
        )

        for file_key in files:
            file = files[file_key]

            if file.filename == "":
                continue

            # Use secure filename + chat_id prefix
            safe_filename = secure_filename(file.filename)
            file_path = os.path.join(UPLOAD_FOLDER, f"{chat_id}_{safe_filename}")

            file.save(file_path)

            extracted_text = None
            is_image = False

            ext = file.filename.lower()

            if ext.endswith(".pdf"):
                with open(file_path, "rb") as f:
                    extracted_text = extract_text_from_pdf(f)

            elif ext.endswith((".xls", ".xlsx")):
                with open(file_path, "rb") as f:
                    extracted_text = extract_text_from_excel(f)

            elif ext.endswith((".ppt", ".pptx", ".pps", ".ppsx", ".pot", ".potx")):
                extracted_text = extract_text_from_ppt(file_path)

            elif ext.endswith((".png", ".jpg", ".jpeg", ".webp")):
                is_image = True

            # Prepare response info
            file_info = {
                "chat_id": chat_id,
                "content_type": file.content_type,
                "filename": file.filename,
                "upload_date": datetime.utcnow().strftime("%a, %d %b %Y %H:%M:%S GMT"),
            }

            if extracted_text and not extracted_text.startswith("[PPT extraction failed"):
                preview = extracted_text[:500] + "..." if len(extracted_text) > 500 else extracted_text
                file_info["extracted_text"] = preview

            uploaded_files_info.append(file_info)

            # Save metadata with active=True
            file_metadata = {
                "user_id": user_id,
                "chat_id": chat_id,
                "filename": file.filename,
                "file_path": file_path,
                "content_type": file.content_type,
                "upload_date": datetime.utcnow(),
                "is_image": is_image,
                "active": True
            }

            if extracted_text and not extracted_text.startswith("[PPT extraction failed"):
                file_metadata["extracted_text"] = extracted_text

            file_metadata_collection.insert_one(file_metadata)

        return jsonify({
            "files": uploaded_files_info,
            "message": "Files uploaded and processed successfully",
            "status": True
        }), 200

    except Exception as e:
        import traceback
        print(traceback.format_exc())
        return jsonify({
            "status": False,
            "error": "File upload failed",
            "details": str(e)
        }), 500


def classify_question_intent(question):
    question_lower = question.lower()
    relationship_keywords = [
        'compare', 'comparison', 'relationship', 'relate', 'connection',
        'both', 'together', 'between', 'versus', 'vs', 'difference',
        'similar', 'common', 'combine', 'overall', 'across', 'all files',
        'correlation', 'link', 'how do', 'what is the relationship'
    ]
    if any(kw in question_lower for kw in relationship_keywords):
        return "relationship"
    return "single"


def custom_talks_chat_controller(data):
    """Handle chat requests with uploaded files"""
    print("---------chat api called")
    
    try:
        user_id = data.get('user_id')
        chat_id = data.get('chat_id')
        question = data.get('question')
        
        if not all([user_id, chat_id, question]):
            return jsonify({
                "status": False, 
                "error": "user_id, chat_id, and question are required"
            }), 400

        # Get or create session + handle title
        session = sessions_collection.find_one({"chat_id": chat_id})
        default_titles = ["Custom Talk", "Files Uploaded"]
        current_title = session.get("chat_title") if session else None

        should_set_title = (
            not session
            or current_title is None
            or current_title.startswith("Custom Talk")
            or any(current_title.startswith(dt) for dt in default_titles)
        )

        if should_set_title:
            new_title = question.strip()[:57] + "..." if len(question.strip()) > 60 else question.strip()
            sessions_collection.update_one(
                {"chat_id": chat_id},
                {
                    "$set": {"chat_title": new_title},
                    "$setOnInsert": {
                        "user_id": user_id,
                        "chat_type": "custom_talks",
                        "created_at": datetime.utcnow()
                    }
                },
                upsert=True
            )
        else:
            save_chat_session_custom(user_id, chat_id)

        # Fetch ONLY active files
        files_metadata = list(file_metadata_collection.find({
            "chat_id": chat_id,
            "active": True
        }).sort("upload_date", -1))

        # Clean up missing files 
        valid_files = []
        for meta in files_metadata[:]:  # copy to avoid modification during iteration
            if meta.get("is_image") and "file_path" in meta:
                if not os.path.exists(meta["file_path"]):
                    print(f"Removing stale missing image: {meta.get('filename')}")
                    file_metadata_collection.delete_one({"_id": meta["_id"]})
                    continue
            valid_files.append(meta)

        files_metadata = valid_files

        # Fetch chat history
        history = list(messages_collection.find({"chat_id": chat_id}).sort("timestamp", 1))

        # Build history context
        history_context = ""
        for msg in history:
            ai_summary = msg.get("answer", {}).get("summary", "")
            if isinstance(ai_summary, list):
                for item in ai_summary:
                    history_context += f"{item.get('filename')}: {item.get('summary')}\n"
            else:
                history_context += str(ai_summary) + "\n"

        # Build context from active files
        context_text = ""
        image_parts = []

        for meta in files_metadata:
            if "extracted_text" in meta and meta["extracted_text"]:
                context_text += f"\n--- Content from {meta['filename']} ---\n{meta['extracted_text']}\n"
            
            elif meta.get("is_image") and "file_path" in meta:
                try:
                    img = Image.open(meta["file_path"])
                    image_parts.append(img)
                except Exception as e:
                    print(f"Error loading image {meta.get('filename')}: {e}")

        # Update title if first message
        if len(history) == 0:
            sessions_collection.update_one(
                {"chat_id": chat_id},
                {"$set": {"chat_title": question[:100]}}
            )

        # Classify the question intent
        intent = classify_question_intent(question)

        # Construct prompt
        file_list_str = ', '.join([f['filename'] for f in files_metadata]) if files_metadata else "No active files"

        if intent == "relationship" and len(files_metadata) > 1:
            prompt_text = f"""
You are an expert document and image analyzer.
The user has uploaded {len(files_metadata)} active files: {file_list_str}

EXTRACTED TEXT CONTENT FROM DOCUMENTS:
{context_text if context_text.strip() else "No text content available."}

PREVIOUS CHAT HISTORY:
{history_context if history_context.strip() else "No previous messages."}

USER QUESTION: {question}

The user is asking about the RELATIONSHIP or COMBINED ANALYSIS across multiple files.
Analyze all active  files together and provide a unified answer that explains:
- How the files relate to each other
- Common themes or connections
- Differences or comparisons
- Overall insights from combining the information

IMPORTANT: Respond in JSON format with a SINGLE combined summary:
{{
  "summary": [
    {{
      "filename": "combined_analysis",
      "summary": "Your detailed combined analysis here..."
    }}
  ]
}}

Use "combined_analysis" or "relationship_analysis" as the filename.
Provide ONE unified summary covering all files together.
"""
        else:
            # INDIVIDUAL FILE ANALYSIS
            prompt_text = f"""
You are an expert document and image analyzer.
The user has uploaded the following active files: {file_list_str}

EXTRACTED TEXT CONTENT FROM DOCUMENTS:
{context_text if context_text.strip() else "No text content available."}

PREVIOUS CHAT HISTORY:
{history_context if history_context.strip() else "No previous messages."}

USER QUESTION: {question}

Answer based only on the active uploaded files (text and images).
If information is not present, say so clearly.

Respond in JSON format:
{{
  "summary": [
    {{"filename": "name1.ext", "summary": "summary for file 1"}},
    {{"filename": "name2.ext", "summary": "summary for file 2"}}
  ]
}}

Use "filename" (not "file") as the key for each file name.
Provide a summary for each uploaded file separately.
"""

        # Generate response
        response = generate_content_with_fallback(
            prompt=prompt_text,
            image_parts=image_parts if image_parts else None
        )

        answer_text = response.text.strip()

        try:
            answer_json = parse_json_response(answer_text)
        except ValueError:
            answer_json = {"summary": answer_text}

        # Save message
        message_entry = {
            "chat_id": chat_id,
            "question": question,
            "answer": answer_json,
            "timestamp": datetime.utcnow(),
            "chat_type": "custom_talks"
        }
        messages_collection.insert_one(message_entry)

        # Clean files list for response
        clean_files = [{
            "filename": f.get("filename"),
            "content_type": f.get("content_type"),
            "upload_date": f.get("upload_date"),
            "is_image": f.get("is_image", False)
        } for f in files_metadata]

        return jsonify({
            "status": True,
            "chat_id": chat_id,
            "answer": answer_json,
            "files": clean_files,
            "active_file_count": len(files_metadata)
        }), 200

    except Exception as e:
        import traceback
        print(traceback.format_exc())
        return jsonify({
            "status": False, 
            "error": str(e)
        }), 500