from flask import Flask, request, jsonify
from flask_cors import CORS
from controllers import (
    test_connection_controller,
    register_controller,
    talksight_controller,
    dashboard_controller,
    get_database_list_controller,
    update_controller,
    delete_database_controller,
    get_chat_list_controller,
    detailed_chat_history_controller,
    user_token_count_controller,
    predictive_analysis_controller,
    get_questions_by_database_controller,
    regenerate_suggested_questions_controller
)
from custom_talks.custom_talks_controller import upload_file_controller, custom_talks_chat_controller

app = Flask(__name__)
CORS(app)

@app.route('/test_connection', methods=['POST'])
def test_connection():
    data = request.json
    if not data:
        return jsonify({'status': False, 'error': 'No data provided'}), 400
    return test_connection_controller(data)

@app.route('/register', methods=['POST'])
def register():
    data = request.json
    if not data:
        return jsonify({'status': False, 'error': 'No data provided'}), 400
    return register_controller(data)

@app.route('/talksight', methods=['POST'])
def talksight():
    data = request.json
    required_fields = ["pk_id", "chat_id", "question"]
    missing_fields = [f for f in required_fields if not data.get(f)]
    if missing_fields:
        return jsonify({"status": False, "error": f"Missing fields: {', '.join(missing_fields)}"}), 400
    return talksight_controller(data)

@app.route('/dashboard', methods=['POST'])
def dashboard():
    data = request.json
    required_fields = ["pk_id", "chat_id", "question"]
    missing_fields = [f for f in required_fields if not data.get(f)]
    if missing_fields:
        return jsonify({"status": False, "error": f"Missing fields: {', '.join(missing_fields)}"}), 400
    return dashboard_controller(data)

@app.route('/predictive_analysis', methods=['POST'])
def predictive_analysis():
    data = request.json
    required_fields = ["pk_id", "chat_id", "question"]
    missing_fields = [f for f in required_fields if not data.get(f)]
    if missing_fields:
        return jsonify({"status": False, "error": f"Missing fields: {', '.join(missing_fields)}"}), 400
    return predictive_analysis_controller(data)

@app.route('/get_questions_by_database', methods=['POST'])
def get_questions_by_database():
    data = request.json
    if not data or (not data.get('pk_ids') and not data.get('pk_id')):
        return jsonify({'status': False, 'error': 'pk_ids or pk_id is required'}), 400
    return get_questions_by_database_controller(data)

@app.route('/regenerate_suggested_questions', methods=['POST'])
def regenerate_suggested_questions():
    data = request.json
    if not data or (not data.get('pk_ids') and not data.get('pk_id')):
        return jsonify({'status': False, 'error': 'pk_ids or pk_id is required'}), 400
    return regenerate_suggested_questions_controller(data)

@app.route('/get_database_list', methods=['POST'])
def get_database_list():
    data = request.get_json(silent=True) or {}
    if not data.get('user_id') or not data.get('db_type'):
        return jsonify({'status': False, 'error': 'user_id and db_type are required'}), 400
    return get_database_list_controller(data)

@app.route('/update', methods=['PATCH'])
def update():
    data = request.json
    required_fields = ["user_id", "db_type", "database_name", "object"]
    missing_fields = [f for f in required_fields if not data.get(f)]
    if missing_fields:
        return jsonify({"status": False, "error": f"Missing fields: {', '.join(missing_fields)}"}), 400
    return update_controller(data)

@app.route('/delete_database', methods=['POST'])
def delete_database():
    data = request.get_json(silent=True) or {}
    required_fields = ["user_id", "db_type", "database_name"]
    missing_fields = [f for f in required_fields if not data.get(f)]
    if missing_fields:
        return jsonify({"status": False, "error": f"Missing fields: {', '.join(missing_fields)}"}), 400
    return delete_database_controller(data)

@app.route('/get_chat_list', methods=['POST'])
def get_chat_list():
    data = request.json
    required_fields = ["user_id"]
    missing_fields = [f for f in required_fields if not data.get(f)]
    if missing_fields:
        return jsonify({"status": False, "error": f"Missing fields: {', '.join(missing_fields)}"}), 400
    return get_chat_list_controller(data)

@app.route('/detailed_chat_history', methods=['POST'])
def detailed_chat_history():
    data = request.json
    required_fields = ["user_id", "chat_id"]
    missing_fields = [f for f in required_fields if not data.get(f)]
    if missing_fields:
        return jsonify({"status": False, "error": f"Missing fields: {', '.join(missing_fields)}"}), 400
    return detailed_chat_history_controller(data)

@app.route('/user_token_count', methods=['POST'])
def user_token_count():
    data = request.json
    if not data or not data.get('user_id'):
        return jsonify({"status": False, "error": "user_id is required"}), 400
    return user_token_count_controller(data)

@app.route('/custom_talks/upload', methods=['POST'])
def custom_talks_upload():
    print("---------upload api called")
    # request.form for user_id/chat_id and request.files for files
    return upload_file_controller(request.form, request.files)

@app.route('/custom_talks/chat', methods=['POST'])
def custom_talks_chat():
    data = request.json
    print("---------chat api called")
    return custom_talks_chat_controller(data)

if __name__ == '__main__':
    app.run(debug=True)