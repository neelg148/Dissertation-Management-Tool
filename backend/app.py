import os
import random 
import csv
import io
import zipfile
import traceback
import math
import json
import pandas as pd
from datetime import datetime, timedelta
from io import BytesIO, StringIO
from openpyxl import Workbook
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
from collections import defaultdict
from flask import Flask, jsonify, request, Response, send_file
from flask_migrate import Migrate
from flask_cors import CORS
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload
from database import db
from models import *
from engines import PanelAssignmentEngine, DemoSchedulerEngine
from utils import *

app = Flask(__name__)

CORS(app)

# Database Configuration
DB_USER = os.environ.get('DB_USER', 'postgres')
DB_PASS = os.environ.get('DB_PASS', 'Juicewrldpsyng3') 
DB_NAME = os.environ.get('DB_NAME', 'postgres') 
DB_HOST = os.environ.get('DB_HOST', 'localhost')
DB_PORT = os.environ.get('DB_PORT', '5432')

app.config['SQLALCHEMY_DATABASE_URI'] = \
    f"postgresql://{DB_USER}:{DB_PASS}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db.init_app(app)
migrate = Migrate(app, db) 
        
@app.route('/api/upload/bulk', methods=['POST']) 
def handle_bulk_upload():
    try:
        if 'file' not in request.files:
            return jsonify({"message": "No file provided"}), 400
        
        file = request.files['file']
        file_type = request.form.get('file_type', '')
        academic_year = request.form.get('academic_year', '')  
        course_code = request.form.get('course_code', 'COMP4027')
        
        if file.filename == '':
            return jsonify({"message": "No file selected"}), 400
        
        if not file_type:
            return jsonify({"message": "No file type specified"}), 400
        
        stream = io.StringIO(file.stream.read().decode("UTF8"), newline=None)
        csv_reader = csv.DictReader(stream)
        
        records_processed = 0
        errors = []
        
        if file_type == 'supervisor':
            records_processed, errors = process_supervisor_csv(csv_reader)
        elif file_type == 'panel_marker':
            records_processed, errors = process_panel_marker_csv(csv_reader)
        elif file_type == 'student':
            if not course_code:
                return jsonify({"message": "Course code is required for student uploads"}), 400
            if not academic_year:
                return jsonify({"message": "Academic year is required for student uploads"}), 400
            records_processed, errors = process_student_csv(csv_reader, course_code, academic_year)
        elif file_type == 'computer':  
            records_processed, errors = process_computer_csv(csv_reader)
        elif file_type == 'project':
            if not academic_year:
                return jsonify({"message": "Academic year is required for project uploads"}), 400
            records_processed, errors = process_project_csv(csv_reader, academic_year)
        else:
            return jsonify({"message": "Invalid file type"}), 400
        
        return jsonify({
            "message": f"Successfully processed {records_processed} records",
            "errors": errors,
            "total_processed": records_processed,
            "error_count": len(errors)
        }), 200
        
    except Exception as e:
        return jsonify({"message": f"Error processing file: {str(e)}"}), 500

@app.route('/api/constraints', methods=['GET', 'POST', 'PATCH'])
def handle_constraints():
    setting_id = 1

    if request.method == 'GET':
        try:
            setting = db.session.get(ConstraintSetting, setting_id)
            if setting is None:
                default_setting = ConstraintSetting(id=setting_id)
                db.session.add(default_setting)
                db.session.commit()
                return jsonify(default_setting.to_dict()), 200
            return jsonify(setting.to_dict()), 200
        except Exception as e:
            return jsonify({"message": f"Error fetching constraints: {str(e)}"}), 500

    if request.method in ['POST', 'PATCH']:
        data = request.get_json()
        setting = db.session.get(ConstraintSetting, setting_id)
        
        if setting is None:
            setting = ConstraintSetting(id=setting_id)
            db.session.add(setting)

        try:
            for key, value in data.items():
                if hasattr(setting, key):
                    if key in ['demo_start_time', 'demo_end_time', 'break_start_time', 'break_end_time']:
                        setattr(setting, key, datetime.strptime(value, '%H:%M').time() if value else None)
                    elif key in ['demo_day_1', 'demo_day_2']:
                        setattr(setting, key, datetime.strptime(value, '%Y-%m-%d').date() if value else None)
                    else:
                        setattr(setting, key, value)
            
            db.session.commit()
            return jsonify({"message": "Constraints updated successfully.", "setting": setting.to_dict()}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"Error updating constraints: {str(e)}"}), 500

@app.route('/api/data/computer', methods=['GET', 'POST'])
def handle_computer_data():
    if request.method == 'POST':
        data = request.get_json()
        required_fields = ['name']
        if not all(k in data for k in required_fields):
            return jsonify({"message": "Missing required field: name."}), 400

        new_computer = Computer(name=data['name'])

        try:
            db.session.add(new_computer)
            db.session.commit()
            return jsonify({"message": f"Computer '{data['name']}' added successfully!", "id": new_computer.id}), 201
        
        except IntegrityError:
            db.session.rollback()
            return jsonify({"message": "Error: Computer name must be unique."}), 409
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"An unexpected error occurred: {str(e)}"}), 500

    active_only = request.args.get('active_only', 'false').lower() == 'true'
    
    query = db.select(Computer)
    if active_only:
        query = query.where(Computer.is_active == True)
        
    computers = db.session.execute(query).scalars().all()
    computer_list = [c.to_dict() for c in computers]
    return jsonify({"data": computer_list}), 200

@app.route('/api/data/computer/<int:computer_id>', methods=['PUT', 'DELETE'])
def handle_single_computer(computer_id):
    computer = db.session.get(Computer, computer_id)
    if not computer:
        return jsonify({"message": "Computer not found."}), 404

    if request.method == 'DELETE':
        try:
            current_year = request.args.get('year')

            if current_year and computer.scheduled_demos:
                active_demos = [
                    demo for demo in computer.scheduled_demos 
                    if demo.project_scheduled and demo.project_scheduled.academic_year == current_year
                ]
                
                if active_demos:
                    return jsonify({
                        "success": False, 
                        "message": f"Cannot archive '{computer.name}'. It is currently scheduled for {len(active_demos)} demo(s) in the {current_year} academic year. Reassign those demos first."
                    }), 409

            # SOFT DELETE: Archive instead of destroying
            computer.is_active = False
            db.session.commit()
            return jsonify({"success": True,"message": f"Computer {computer_id} archived successfully."}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({"success": False,"message": f"Error archiving computer: {str(e)}"}), 500

    if request.method == 'PUT':
        data = request.get_json()
        if 'name' not in data:
            return jsonify({"message": "Missing required field: name."}), 400
        
        computer.name = data['name']

        try:
            db.session.commit()
            return jsonify({"message": "Computer updated successfully.", "computer": computer.to_dict()}), 200
        except IntegrityError:
            db.session.rollback()
            return jsonify({"message": "Error: Computer name must be unique."}), 409
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"Error updating computer: {str(e)}"}), 500

@app.route('/api/data/staff', methods=['GET', 'POST'])
def handle_staff_data():
    if request.method == 'POST':
        data = request.get_json()
        
        required_fields = ['name', 'surname', 'email', 'short_name']
        if not all(k in data for k in required_fields):
            return jsonify({"message": "Missing required fields (name, surname, email, short_name)."}), 400

        is_supervisor = data.get('is_supervisor', False)
        is_panel_marker = data.get('is_panel_marker', False)
        
        new_staff = Staff(
            name=data['name'],
            surname=data['surname'],
            email=data['email'],
            short_name=data['short_name'],
            is_supervisor=is_supervisor,
            is_panel_marker=is_panel_marker
        )

        try:
            db.session.add(new_staff)
            db.session.commit()
            return jsonify({"message": f"Staff member {data['short_name']} added successfully!", "id": new_staff.id}), 201
        
        except IntegrityError:
            db.session.rollback()
            return jsonify({"message": "Error: Email or Short Name already exists. Must be unique."}), 409
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"An unexpected error occurred: {str(e)}"}), 500

    active_only = request.args.get('active_only', 'false').lower() == 'true'
    
    query = db.select(Staff)
    if active_only:
        query = query.where(Staff.is_active == True)
        
    staff_members = db.session.execute(query).scalars().all()
    staff_list = [s.to_dict() for s in staff_members]
    
    return jsonify({"data": staff_list}), 200


@app.route('/api/data/staff/<int:staff_id>', methods=['GET', 'PUT', 'DELETE'])
def handle_single_staff(staff_id):
    staff_member = db.session.get(Staff, staff_id)
    
    if not staff_member:
        return jsonify({"message": "Staff member not found."}), 404

    if request.method == 'GET':
        return jsonify(staff_member.to_dict()), 200

    if request.method == 'DELETE':
        try:
            current_year = request.args.get('year')
            if staff_member.is_supervisor and current_year:
                active_projects = [p for p in staff_member.supervised_projects if p.academic_year == current_year]
                
                if active_projects:
                    return jsonify({
                        "success": False, 
                        "message": f"Cannot archive '{staff_member.short_name}'. This staff member is currently supervising {len(active_projects)} project(s) in the {current_year} academic year. Unassign them first."
                    }), 409
            
            # SOFT DELETE: Archive instead of destroying
            staff_member.is_active = False
            db.session.commit()
            return jsonify({"success": True, "message": f"Staff member {staff_id} ({staff_member.short_name}) archived successfully."}), 200
            
        except Exception as e:
            db.session.rollback()
            return jsonify({"success": False, "message": f"Error archiving staff member: {str(e)}"}), 500

    if request.method == 'PUT':
        data = request.get_json()

        for key, value in data.items():
            if hasattr(staff_member, key):
                setattr(staff_member, key, value)
        
        try:
            db.session.commit()
            return jsonify({
                "message": f"Staff member {staff_member.short_name} updated successfully.",
                "staff": staff_member.to_dict()
            }), 200
        except IntegrityError:
            db.session.rollback()
            return jsonify({"message": "Error: Email or Short Name must be unique."}), 409
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"Error updating staff member: {str(e)}"}), 500


@app.route('/api/data/panel_markers', methods=['GET'])
def get_panel_markers():
    panel_markers = db.session.execute(
        db.select(Staff).filter_by(is_panel_marker=True)
    ).scalars().all()
    
    marker_list = [s.to_dict() for s in panel_markers]
    
    return jsonify({"data": marker_list}), 200

@app.route('/api/data/student', methods=['GET', 'POST'])
def handle_student_data():
    if request.method == 'POST':
        data = request.get_json()
        required_fields = ['student_id', 'name', 'surname', 'email', 'project_course']
        if not all(k in data for k in required_fields):
            return jsonify({"message": "Missing required fields (ID, Name, Surname, Email, Course)."}), 400
        
        existing_student = db.session.execute(
            db.select(Student).where(
                db.and_(
                    db.or_(Student.student_id == data['student_id'], Student.email == data['email']),
                    Student.academic_year == data['academic_year']
                )
            )
        ).scalar_one_or_none()

        if existing_student:
            return jsonify({"message": f"Error: Student ID or Email already exists in {data['academic_year']}."}), 409

        new_student = Student(
            student_id=data['student_id'],
            name=data['name'],
            surname=data['surname'],
            email=data['email'],
            project_course=data['project_course'],
            academic_year=data.get('academic_year')
        )

        try:
            db.session.add(new_student)
            db.session.commit()
            return jsonify({"message": f"Student {data['student_id']} added successfully!", "id": new_student.id}), 201
        
        except IntegrityError:
            db.session.rollback()
            return jsonify({"message": "Error: Student ID or Email already exists. Must be unique."}), 409
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"An unexpected error occurred: {str(e)}"}), 500

    year = request.args.get('year', 'all')
    
    query = db.select(Student).options(db.joinedload(Student.project))
    if year != 'all':
        query = query.where(Student.academic_year == year)
        
    students = db.session.execute(query).scalars().all()
    student_list = [s.to_dict(include_project_details=True) for s in students]
    
    return jsonify({"data": student_list}), 200

@app.route('/api/data/student/<int:student_id>', methods=['GET', 'PUT', 'DELETE', 'PATCH'])
def handle_single_student(student_id):
    student = db.session.get(Student, student_id)
    if not student:
        return jsonify({"message": "Student not found."}), 404
    
    if request.method == 'DELETE':
        try:
            db.session.delete(student)
            db.session.commit()
            return jsonify({"success": True,"message": f"Student {student_id} deleted successfully."}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"success": False,"message": f"Error deleting student: {str(e)}"}), 500

    if request.method in ['PUT', 'PATCH']:
        data = request.get_json()
        
        is_pairing_update = 'project_id' in data and len(data) == 1

        if is_pairing_update:
            project_id = data.get('project_id')
            
            if project_id is not None:
                project = db.session.get(Project, project_id)
                if not project:
                    return jsonify({"message": "Invalid project ID provided."}), 400
                if project.student and project.student.id != student.id:
                    return jsonify({"message": "Project is already assigned to another student."}), 409
            
            student.project_id = project_id 
        else:
            for key, value in data.items():
                if hasattr(student, key):
                    if key != 'project_id': 
                        setattr(student, key, value)
        
        try:
            db.session.commit()
            return jsonify({"message": "Student record updated successfully.", "student": student.to_dict()}), 200
        except IntegrityError:
            db.session.rollback()
            return jsonify({"message": "Error: Student ID, Email, or Project ID is already in use."}), 409
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"Error updating student: {str(e)}"}), 500
    
    return jsonify(student.to_dict()), 200

@app.route('/api/data/project', methods=['GET', 'POST'])
def handle_project_data():
    if request.method == 'POST':
        data = request.get_json()
        required_fields = ['title', 'course', 'supervisor_id']
        if not all(k in data for k in required_fields):
            return jsonify({"message": "Missing required fields (title, course, supervisor_id)."}), 400

        supervisor = db.session.get(Staff, data['supervisor_id'])
        if not supervisor or not supervisor.is_supervisor:
            return jsonify({"message": "Invalid Supervisor ID provided. Please select a valid Supervisor."}), 400

        new_project = Project(
            title=data['title'],
            course=data['course'],
            supervisor_id=data['supervisor_id'],
            academic_year=data.get('academic_year')
        )

        try:
            db.session.add(new_project)
            db.session.commit()
            return jsonify({"message": f"Project '{data['title']}' added successfully!", "id": new_project.id}), 201
        
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"An unexpected error occurred: {str(e)}"}), 500

    year = request.args.get('year', 'all')
    query = db.select(Project).options(db.joinedload(Project.supervisor)).options(db.joinedload(Project.student))

    if year != 'all':
        query = query.where(Project.academic_year == year)

    projects = db.session.execute(query).scalars().all()
    
    project_list = [p.to_dict(include_student_details=True) for p in projects]
    
    return jsonify({"data": project_list}), 200

@app.route('/api/init-constraints', methods=['POST'])
def init_constraints():
    try:
        setting = db.session.get(ConstraintSetting, 1)
        if setting is None:
            default_setting = ConstraintSetting(id=1)
            db.session.add(default_setting)
            db.session.commit()
            return jsonify({"message": "Constraints initialised with default values", "setting": default_setting.to_dict()}), 201
        else:
            return jsonify({"message": "Constraints already exist", "setting": setting.to_dict()}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Error initialising constraints: {str(e)}"}), 500

@app.route('/api/data/project/<int:project_id>', methods=['GET', 'PUT', 'DELETE'])
def handle_single_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"message": "Project not found."}), 404

    if request.method == 'DELETE':
        try:
            if project.student:
                student = project.student
                student.project_id = None
                
            if project.panel_assignments or project.demo_schedule:
                return jsonify({"success": False,"message": "Cannot delete. Project is linked to algorithm-generated data (Panel Assignment or Demo Schedule)."}), 409

            db.session.delete(project)
            db.session.commit()
            return jsonify({"success": True,"message": f"Project {project_id} deleted successfully."}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"success": False,"message": f"Error deleting project: {str(e)}"}), 500

    if request.method == 'PUT':
        data = request.get_json()
        supervisor = db.session.get(Staff, data.get('supervisor_id'))
        if not supervisor or not supervisor.is_supervisor:
            return jsonify({"message": "Invalid Supervisor ID provided. Please select a valid Supervisor."}), 400
        
        for key, value in data.items():
            if hasattr(project, key):
                setattr(project, key, value)
        
        try:
            db.session.commit()
            return jsonify({"message": "Project updated successfully.", "project": project.to_dict()}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": f"Error updating project: {str(e)}"}), 500
    
    return jsonify(project.to_dict()), 200

@app.route('/api/data/supervisors/<int:staff_id>', methods=['DELETE'])
def delete_supervisor(staff_id):
    return handle_single_staff(staff_id)

@app.route('/api/data/panel_markers/<int:staff_id>', methods=['DELETE'])
def delete_panel_marker(staff_id):
    return handle_single_staff(staff_id)

@app.route('/api/data/supervisors', methods=['GET'])
def get_supervisors():
    supervisors = db.session.execute(
        db.select(Staff).filter_by(is_supervisor=True, is_active=True)
    ).scalars().all()
    
    supervisor_list = [{
        'id': s.id,
        'short_name': s.short_name,
        'full_name': f"{s.name} {s.surname}"
    } for s in supervisors]
    
    return jsonify({"data": supervisor_list}), 200

@app.route('/api/data/unassigned_data', methods=['GET'])
def get_unassigned_data():
    
    target_year = request.args.get('year') 

    student_query = db.select(Student).where(Student.project_id == None)
    if target_year and target_year != 'all':
        student_query = student_query.where(Student.academic_year == target_year)
    unassigned_students = db.session.execute(student_query).scalars().all()
    
    project_query = db.select(Project).filter(Project.student == None).options(db.joinedload(Project.supervisor))
    if target_year and target_year != 'all':
        project_query = project_query.where(Project.academic_year == target_year)
    unassigned_projects = db.session.execute(project_query).scalars().all()
    
    unassigned_students_list = [{
        'id': s.id,
        'display_name': f"{s.student_id} - {s.name} {s.surname}"
    } for s in unassigned_students]

    unassigned_projects_list = [{
        'id': p.id,
        'display_name': f"{p.title} (Supervisor: {p.supervisor.short_name})"
    } for p in unassigned_projects]
    
    return jsonify({
        "unassigned_students": unassigned_students_list,
        "unassigned_projects": unassigned_projects_list
    }), 200

@app.route('/')
def home():
    db_status = "Connection successful!"
    try:
        project_count = db.session.execute(db.select(Project)).scalars().all()
        staff_count = db.session.execute(db.select(Staff)).scalars().all()
        computer_count = db.session.execute(db.select(Computer)).scalars().all()
        db_status = f"Connected. Models loaded. Found {len(project_count)} projects, {len(staff_count)} staff, and {len(computer_count)} computers."
    except Exception as e:
        db_status = f"Connection failed. Error: {str(e)}"

    return jsonify({
        "message": "Backend API is running. Core data models established.",
        "database_status": db_status
    })


@app.route('/process/files', methods=['POST'])
def process_files():
    try:
        if 'nottingham_file' not in request.files or 'moodle_file' not in request.files:
            return jsonify({"message": "Both Nottingham Hub and Moodle PAS files are required"}), 400
        
        nottingham_file = request.files['nottingham_file']
        moodle_file = request.files['moodle_file']
        
        if nottingham_file.filename == '' or moodle_file.filename == '':
            return jsonify({"message": "No file selected"}), 400
        
        course_code = request.form.get('course_code', 'COMP3003')
        selected_orientation = request.form.get('selected_orientation', 'supervisor')
        
        try:
            nottingham_content = nottingham_file.read()
            moodle_content = moodle_file.read()
            
            try:
                nottingham_text = nottingham_content.decode('utf-8')
            except UnicodeDecodeError:
                nottingham_text = nottingham_content.decode('latin-1')
                
            try:
                moodle_text = moodle_content.decode('utf-8')
            except UnicodeDecodeError:
                moodle_text = moodle_content.decode('latin-1')
                
        except Exception as e:
            return jsonify({"message": f"Error reading files: {str(e)}"}), 400
        
        nottingham_stream = StringIO(nottingham_text)
        moodle_stream = StringIO(moodle_text)
        
        try:
            nottingham_df = pd.read_csv(nottingham_stream)
            moodle_df = pd.read_csv(moodle_stream)
        except Exception as e:
            return jsonify({"message": f"Error parsing CSV files: {str(e)}"}), 400
        
        target_year = request.form.get('year') 
    
        if selected_orientation == 'supervisor':
            output_df, errors, success_count = generate_supervisor_oriented_file(nottingham_df, moodle_df, course_code)
        else:  
            output_df, errors, success_count = generate_panel_marker_oriented_file(nottingham_df, moodle_df, course_code, target_year)
        
        if output_df.empty:
            output_df = pd.DataFrame(columns=['username', 'password', 'firstname', 'lastname', 'email', 'auth', 'course1', 'group1'])
        
        output = StringIO()
        output_df.to_csv(output, index=False)
        output.seek(0)
        
        csv_content = output.getvalue()
        
        filename = f"{course_code}_{selected_orientation}_grouping.csv"
        
        response_data = {
            'filename': filename,
            'csv_content': csv_content,
            'success_count': success_count,
            'total_rows': len(moodle_df),
            'errors': errors,
            'has_data': len(output_df) > 0
        }
        
        return jsonify(response_data), 200
        
    except Exception as e:
        return jsonify({"message": f"Error processing files: {str(e)}", 'errors': [], 'success_count': 0}), 500

@app.route('/api/mappings/panel_assignments', methods=['GET'])
def get_panel_assignments_with_hidden_ids():
    try:
        target_year = request.args.get('year') 
        
        query = db.select(PanelAssignment).join(Project)
        
        if target_year and target_year != 'all':
            query = query.where(Project.academic_year == target_year)

        assignments = db.session.execute(
            query 
            .options(db.joinedload(PanelAssignment.project).joinedload(Project.supervisor))
            .options(db.joinedload(PanelAssignment.panel_member))
        ).scalars().all()
        
        assignment_list = []
        for assignment in assignments:
            hidden_id = db.session.execute(
                db.select(HiddenID).where(HiddenID.panel_member_id == assignment.panel_member_id)
            ).scalar_one_or_none()
            
            supervisor_info = "Not Assigned"
            if assignment.project and assignment.project.supervisor:
                supervisor = assignment.project.supervisor
                supervisor_info = f"{supervisor.name} {supervisor.surname} ({supervisor.short_name})"
            
            assignment_list.append({
                'project_id': assignment.project_id,
                'project_title': assignment.project.title if assignment.project else 'N/A',
                'supervisor_info': supervisor_info,
                'panel_member_id': assignment.panel_member_id,
                'panel_member_name': f"{assignment.panel_member.name} {assignment.panel_member.surname}",
                'hidden_id': hidden_id.hidden_id_string if hidden_id else 'Not Assigned',
                'assignment_rank': assignment.assignment_rank,
                'is_demo_marker': assignment.is_demo_marker
            })
        
        return jsonify({"data": assignment_list}), 200
    except Exception as e:
        return jsonify({"message": f"Error fetching assignments: {str(e)}"}), 500
        
@app.route('/api/data/project/filter/<year>')
def get_projects_by_year(year):
    try:
        if year == 'all':
            projects = db.session.execute(db.select(Project)).scalars().all()
        else:
            projects = db.session.execute(
                db.select(Project).where(Project.academic_year == year)
            ).scalars().all()
        
        project_list = [p.to_dict(include_student_details=True) for p in projects]
        return jsonify({"data": project_list}), 200
    except Exception as e:
        return jsonify({"message": f"Error filtering projects: {str(e)}"}), 500


@app.route('/api/mappings/hidden_ids', methods=['GET'])
def get_hidden_id_mappings():
    try:
        hidden_ids = db.session.execute(
            db.select(HiddenID)
            .options(db.joinedload(HiddenID.staff))
        ).scalars().all()
        
        mapping_list = []
        for hidden_id in hidden_ids:
            mapping_list.append({
                'hidden_id': hidden_id.hidden_id_string,
                'staff_id': hidden_id.panel_member_id,
                'staff_name': f"{hidden_id.staff.name} {hidden_id.staff.surname}",
                'staff_email': hidden_id.staff.email,
                'staff_short_name': hidden_id.staff.short_name
            })
        
        return jsonify({"data": mapping_list}), 200
    except Exception as e:
        return jsonify({"message": f"Error fetching hidden ID mappings: {str(e)}"}), 500

@app.route('/api/detect/conflicts', methods=['POST'])
def detect_conflicts():
    try:
        target_year = request.form.get('year')

        if 'marking_bands_file' not in request.files or 'supervisor_marks_file' not in request.files:
            return jsonify({"message": "Both marking bands and supervisor marks files are required"}), 400
        
        marking_bands_file = request.files['marking_bands_file']
        supervisor_marks_file = request.files['supervisor_marks_file']
        
        if marking_bands_file.filename == '' or supervisor_marks_file.filename == '':
            return jsonify({"message": "No file selected"}), 400
        
        marking_data = defaultdict(list)
        
        def safe_str(obj):
            if obj is None:
                return ''
            if isinstance(obj, str):
                return (obj
                        .replace('≥', '>=')
                        .replace('≤', '<=')
                        .replace('–', '-')  
                        .replace('—', '-')  
                        .strip())
            try:
                return str(obj)
            except:
                return ''
        
        def process_excel_file_content(file_content, filename_context=""):
            excel_file = io.BytesIO(file_content)
            
            try:
                xls = pd.ExcelFile(excel_file)
                sheet_name = 'Allocated Projects' if 'Allocated Projects' in xls.sheet_names else xls.sheet_names[0]
                
                df_raw = pd.read_excel(xls, sheet_name=sheet_name, header=None)
                
                header_row_idx = None
                for idx, row in df_raw.iterrows():
                    row_str = row.astype(str).apply(safe_str)
                    if row_str.str.contains('ID number', case=False, na=False).any():
                        header_row_idx = idx
                        break
                
                if header_row_idx is None:
                    return
                
                df = pd.read_excel(xls, sheet_name=sheet_name, header=header_row_idx)
                
                df.columns = [safe_str(col) for col in df.columns]
                
                id_column = None
                for col in df.columns:
                    col_lower = safe_str(col).lower()
                    if 'id' in col_lower or 'student' in col_lower:
                        id_column = col
                        break
                
                if not id_column and 'ID number' in df.columns:
                    id_column = 'ID number'
                
                if not id_column:
                    for col in df.columns:
                        if df[col].dtype in ['int64', 'float64']:
                            id_column = col
                            break
                
                if not id_column:
                    return
                
                bucket_column = None
                for col in df.columns:
                    col_lower = safe_str(col).lower()
                    if 'bucket' in col_lower or 'mark' in col_lower or 'band' in col_lower:
                        bucket_column = col
                        break
                
                if not bucket_column:
                    possible_bucket_cols = ['Bucket', 'Overall Bucket', 'Band', 'Overall Band', 'Mark', 'Overall Mark']
                    for col in possible_bucket_cols:
                        if col in df.columns:
                            bucket_column = col
                            break
                
                if not bucket_column and len(df.columns) >= 5:
                    bucket_column = df.columns[4] if len(df.columns) > 4 else None
                
                if not bucket_column:
                    return
                
                for idx, row in df.iterrows():
                    row_dict = row.to_dict()
                    
                    student_id_raw = row_dict.get(id_column)
                    if pd.isna(student_id_raw):
                        continue
                    
                    student_id = safe_str(student_id_raw)
                    
                    if not student_id or student_id.lower() in ['nan', 'none', '', ' ', 'id number']:
                        continue
                    
                    if (any(marker in student_id for marker in ['[>=', '[<', '[', ']', '%', 'Excellent', 'Good', 'Poor', 'Adequate', 'Very good', 'Outstanding']) or
                        not any(char.isdigit() for char in student_id)):
                        continue
                    
                    if student_id.endswith('.0'):
                        student_id = student_id[:-2]
                    
                    bucket = ''
                    if bucket_column in row_dict:
                        bucket_val = row_dict[bucket_column]
                        if pd.notna(bucket_val):
                            bucket = safe_str(bucket_val)
                    
                    if not bucket:
                        for key, val in row_dict.items():
                            if pd.notna(val):
                                val_str = safe_str(val)
                                if any(marker in val_str for marker in ['%]', '[>=', '[<', '[>', 'Excellent', 'Good', 'Poor', 'Adequate', 'Very good', 'Outstanding']):
                                    bucket = val_str
                                    break
                    
                    if not bucket:
                        continue
                    
                    comments = ''
                    if 'Comments' in row_dict and pd.notna(row_dict['Comments']):
                        comments = safe_str(row_dict['Comments'])
                    
                    min_r, max_r = get_bucket_range(bucket)
                    sort_val = min_r if min_r is not None else -1
                    
                    entry = {
                        'bucket': bucket,
                        'sort_val': sort_val,
                        'range': (min_r, max_r),
                        'comments': comments,
                        'filename': filename_context
                    }
                    
                    marking_data[student_id].append(entry)
                    
            except Exception as e:
                traceback.print_exc()

        if marking_bands_file.filename.lower().endswith('.zip'):
            with zipfile.ZipFile(io.BytesIO(marking_bands_file.read())) as zip_file:
                for file_info in zip_file.filelist:
                    if file_info.filename.lower().endswith('.xlsx') and not file_info.filename.startswith('~'):
                        with zip_file.open(file_info) as inner_file:
                            process_excel_file_content(inner_file.read(), file_info.filename)
        elif marking_bands_file.filename.lower().endswith('.xlsx'):
            process_excel_file_content(marking_bands_file.read(), marking_bands_file.filename)
        
        supervisor_marks = {}
        supervisor_content = supervisor_marks_file.read()
        xls_sup = pd.ExcelFile(io.BytesIO(supervisor_content))
        df_sup = pd.read_excel(xls_sup, sheet_name=0)
        
        df_sup.columns = [safe_str(col) for col in df_sup.columns]
        
        sup_id_col = None
        sup_mark_col = None
        
        for col in df_sup.columns:
            c_str = safe_str(col).lower()
            if any(k in c_str for k in ['id', 'student']):
                sup_id_col = col
            elif any(k in c_str for k in ['mark', 'score', 'supervisor', 'grade', 'percentage']):
                sup_mark_col = col
                
        if not sup_id_col: 
            sup_id_col = df_sup.columns[0]
        if not sup_mark_col and len(df_sup.columns) > 1: 
            sup_mark_col = df_sup.columns[1]
        
        for _, row in df_sup.iterrows():
            sid_raw = row[sup_id_col]
            if pd.isna(sid_raw):
                continue
                
            sid = safe_str(sid_raw)
            if not sid or sid.lower() in ['nan', 'none', '']: 
                continue
            
            if sid.endswith('.0'):
                sid = sid[:-2]
            
            try:
                val = float(row[sup_mark_col]) if sup_mark_col else None
            except:
                val = None
                
            supervisor_marks[sid] = {'mark': val}
        
        report_rows = []
        
        all_ids = set(marking_data.keys()) | set(supervisor_marks.keys())
        
        all_panel_assignments = {}
        
        query = (
            db.select(Student, Project, PanelAssignment, Staff)
            .join(Project, Student.project_id == Project.id, isouter=True)
            .join(PanelAssignment, Project.id == PanelAssignment.project_id, isouter=True)
            .join(Staff, PanelAssignment.panel_member_id == Staff.id, isouter=True)
        )

        if target_year and target_year != 'all':
            query = query.where(Project.academic_year == target_year)
        else:
            query = query.where(Student.student_id.in_(all_ids) if all_ids else True)

        students_with_assignments = db.session.execute(query).all()
        
        for student, project, assignment, staff in students_with_assignments:
            if student and student.student_id:
                student_id = student.student_id
                if student_id not in all_panel_assignments:
                    all_panel_assignments[student_id] = []
                
                if assignment and staff:
                    all_panel_assignments[student_id].append({
                        'assignment_rank': assignment.assignment_rank,
                        'is_demo_marker': assignment.is_demo_marker,
                        'staff_name': f"{safe_str(staff.name)} {safe_str(staff.surname)} ({safe_str(staff.short_name)})"
                    })
        
        for student_id in all_panel_assignments:
            all_panel_assignments[student_id].sort(key=lambda x: x['assignment_rank'])
        
        for student_id in all_ids:
            safe_student_id = student_id
            
            student = db.session.execute(
                db.select(Student).where(Student.student_id == safe_student_id)
            ).scalar_one_or_none()
            
            if not student:
                student_name = ''
                student_surname = ''
                course = ''
                supervisor_display = 'N/A'
                demo_marker_display = 'N/A'
                panel_marker_names = ['N/A', 'N/A', 'N/A']
            else:
                project = None
                supervisor = None
                demo_marker = None
                panel_marker_names = []
                
                if student.project_id:
                    project = db.session.get(Project, student.project_id)
                    if project:
                        if project.supervisor_id:
                            supervisor_staff = db.session.get(Staff, project.supervisor_id)
                            if supervisor_staff:
                                supervisor = f"{safe_str(supervisor_staff.name)} {safe_str(supervisor_staff.surname)} ({safe_str(supervisor_staff.short_name)})"
                        
                        if student_id in all_panel_assignments:
                            for assignment_info in all_panel_assignments[student_id]:
                                panel_marker_names.append(assignment_info['staff_name'])
                                if assignment_info['is_demo_marker']:
                                    demo_marker = assignment_info['staff_name']
                        else:
                            # Fallback: query directly if not in pre-fetched data
                            panel_assignments = db.session.execute(
                                db.select(PanelAssignment, Staff)
                                .join(Staff, PanelAssignment.panel_member_id == Staff.id)
                                .where(PanelAssignment.project_id == project.id)
                                .order_by(PanelAssignment.assignment_rank)
                            ).all()
                            
                            for assignment, panel_staff in panel_assignments:
                                pm_info = f"{safe_str(panel_staff.name)} {safe_str(panel_staff.surname)} ({safe_str(panel_staff.short_name)})"
                                panel_marker_names.append(pm_info)
                                if assignment.is_demo_marker:
                                    demo_marker = pm_info
                
                student_name = safe_str(student.name) if student.name else ''
                student_surname = safe_str(student.surname) if student.surname else ''
                course = safe_str(student.project_course) if student.project_course else ''
                supervisor_display = supervisor if supervisor else 'N/A'
                demo_marker_display = demo_marker if demo_marker else 'N/A'
                
                while len(panel_marker_names) < 3:
                    panel_marker_names.append('N/A')
                panel_marker_names = panel_marker_names[:3]
            
            entries = marking_data.get(student_id, [])
            sup_info = supervisor_marks.get(student_id, {})
            sup_mark = sup_info.get('mark')
            
            if len(entries) != 3:
                # If a student doesn't have exactly 3 panel marks
                # Create one row with "Missing Panel Marks" status
                status_msg = f"Missing Panel Marks (have {len(entries)}, need 3)"
                
                report_rows.append({
                    'ID': student_id,
                    'Name': student_name,
                    'Surname': student_surname,
                    'Course': course,
                    'Supervisor': supervisor_display,
                    'Demo Marker': demo_marker_display,
                    'PMs': ', '.join(panel_marker_names),  
                    'Bucket': 'N/A',
                    'Supervisor mark': sup_mark if sup_mark else '',
                    'Status': status_msg,
                    'Comments': '',
                    '_highlight': False,
                    '_is_median': False
                })
                continue

            sorted_entries = sorted(entries, key=lambda x: x['sort_val'])
            
            for i, entry in enumerate(sorted_entries):
                bucket_min, bucket_max = entry['range']
                bucket_str = safe_str(entry['bucket'])
                
                pm_name = panel_marker_names[i] if i < len(panel_marker_names) else f"PM {i+1}"
                
                is_median = (i == 1)
                role = ""
                status = ""
                
                if is_median:
                    if sup_mark is None:
                        status = "Missing Supervisor Mark"
                    elif bucket_min is None or bucket_max is None:
                        status = "Unknown Bucket Format"
                    else:
                        if bucket_min <= sup_mark <= bucket_max:
                            status = "Consistent"
                        else:
                            status = f"CONFLICT: Mark {sup_mark} outside [{bucket_min}%, {bucket_max}%] range"
                else:
                    status = ""  
                
                report_rows.append({
                    'ID': student_id,
                    'Name': student_name,
                    'Surname': student_surname,
                    'Course': course,
                    'Supervisor': supervisor_display,
                    'Demo Marker': demo_marker_display,
                    'PMs': pm_name,  
                    'Bucket': bucket_str,
                    'Supervisor mark': sup_mark if is_median else '',  
                    'Status': safe_str(status),  
                    'Comments': safe_str(entry['comments']) if entry['comments'] else '',
                    '_highlight': 'CONFLICT' in status,
                    '_is_median': is_median
                })
        
        if not report_rows:
            return jsonify({"message": "No data processed. Check file formats and try again."}), 400
        
        df_out = pd.DataFrame(report_rows)
        
        column_order = [
            'ID', 'Name', 'Surname', 'Course', 'Supervisor', 'Demo Marker',
            'PMs', 'Bucket', 'Supervisor mark', 'Status', 'Comments'
        ]
        
        for col in column_order:
            if col not in df_out.columns:
                df_out[col] = ''
        
        df_final = df_out[column_order]
        
        highlight_mask = df_out['_highlight'].fillna(False).astype(bool)
        median_mask = df_out['_is_median'].fillna(False).astype(bool)
        
        output = io.BytesIO()
        
        with pd.ExcelWriter(output, engine='xlsxwriter') as writer:
            df_final.to_excel(writer, index=False, sheet_name='Conflict Report')
            
            workbook = writer.book
            worksheet = writer.sheets['Conflict Report']
            
            conflict_format = workbook.add_format({
                'bg_color': '#FFC7CE',  
                'font_color': '#9C0006'  
            })
            
            median_format = workbook.add_format({
                'bg_color': '#FFF2CC',  
                'font_color': '#000000'
            })
            
            header_format = workbook.add_format({
                'bold': True,
                'text_wrap': True,
                'valign': 'top',
                'bg_color': '#D9E1F2',  
                'border': 1
            })
            
            for col_num, value in enumerate(df_final.columns.values):
                worksheet.write(0, col_num, safe_str(value), header_format)
            
            for row_idx in range(len(df_final)):
                excel_row_num = row_idx + 1  
                
                if median_mask.iloc[row_idx]:
                    worksheet.set_row(excel_row_num, cell_format=median_format)
                
                if highlight_mask.iloc[row_idx]:
                    worksheet.set_row(excel_row_num, cell_format=conflict_format)
            
            for i, col in enumerate(df_final.columns):
                max_len = 0
                for val in df_final[col]:
                    try:
                        str_val = safe_str(val)
                        if len(str_val) > max_len:
                            max_len = len(str_val)
                    except:
                        pass
                
                header_len = len(safe_str(col))
                if header_len > max_len:
                    max_len = header_len
                
                adjusted_width = min(max_len + 2, 50)
                worksheet.set_column(i, i, adjusted_width)
            
            worksheet.freeze_panes(1, 0)
            
            worksheet.autofilter(0, 0, len(df_final), len(df_final.columns) - 1)

        output.seek(0)
        
        return send_file(
            output,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            as_attachment=True,
            download_name='conflict_report.xlsx'
        )

    except Exception as e:
        return jsonify({"message": f"Error detecting conflicts: {str(e)}"}), 500

@app.route('/api/panel_assignments/results', methods=['GET'])
def get_panel_assignment_results():
    try:
        target_year = request.args.get('year')

        query = db.select(PanelAssignment).join(Project)
        if target_year and target_year != 'all':
            query = query.where(Project.academic_year == target_year)
            
        assignments = db.session.execute(
            query 
            .options(db.joinedload(PanelAssignment.project).joinedload(Project.supervisor))
            .options(db.joinedload(PanelAssignment.project).joinedload(Project.student))
            .options(db.joinedload(PanelAssignment.panel_member))
        ).scalars().all()
        
        projects_map = {}
        for assignment in assignments:
            project_id = assignment.project_id
            if project_id not in projects_map:
                project = assignment.project
                projects_map[project_id] = {
                    'project_id': project_id,
                    'project_title': project.title if project else 'N/A',
                    'course': project.course if project else 'N/A',
                    'student_id': project.student.student_id if project and project.student else 'N/A',
                    'student_name': f"{project.student.name} {project.student.surname}" if project and project.student else 'Unassigned',
                    'supervisor_short_name': project.supervisor.short_name if project and project.supervisor else 'N/A',
                    'panel_member_1_name': '',
                    'panel_member_2_name': '',
                    'panel_member_3_name': '',
                    'demo_marker_name': '',
                    'hidden_id_1': '',
                    'hidden_id_2': '',
                    'hidden_id_3': '',
                    'pm1_email': '',
                    'pm2_email': '',
                    'pm3_email': ''
                }
            
            hidden_id = db.session.execute(
                db.select(HiddenID).where(HiddenID.panel_member_id == assignment.panel_member_id)
            ).scalar_one_or_none()
            
            rank = assignment.assignment_rank
            projects_map[project_id][f'panel_member_{rank}_name'] = f"{assignment.panel_member.name} {assignment.panel_member.surname}"
            projects_map[project_id][f'hidden_id_{rank}'] = hidden_id.hidden_id_string if hidden_id else 'N/A'
            projects_map[project_id][f'pm{rank}_email'] = assignment.panel_member.email
            
            if rank == 1:
                projects_map[project_id]['demo_marker_name'] = f"{assignment.panel_member.name} {assignment.panel_member.surname}"
        
        assignment_list = list(projects_map.values())
        
        workload_data = db.session.execute(
            db.select(
                PanelAssignment.panel_member_id,
                db.func.count(PanelAssignment.id).label('assignment_count')
            )
            .group_by(PanelAssignment.panel_member_id)
        ).all()
        
        if workload_data:
            counts = [row.assignment_count for row in workload_data]
            stats = {
                'avg': sum(counts) / len(counts),
                'min': min(counts),
                'max': max(counts)
            }
        else:
            stats = {'avg': 0, 'min': 0, 'max': 0}
        
        return jsonify({
            "data": assignment_list,
            "workload_stats": stats,
            "total_projects": len(assignment_list)
        }), 200
        
    except Exception as e:
        return jsonify({"message": f"Error fetching assignment results: {str(e)}"}), 500

@app.route('/api/algorithm/run_hh1', methods=['POST'])
def run_hh1_panel_assignment():
    try:
        data = request.get_json() or {}
        target_year = data.get('year')

        if not target_year:
            return jsonify({"message": "Academic year is required to run the algorithm."}), 400

        engine = PanelAssignmentEngine(db.session, target_year)
        success, result = engine.run_assignment()

        if success:
            return jsonify(result), 200
        else:
            return jsonify(result), 400
            
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Fatal error during HH1 execution: {str(e)}"}), 500

@app.route('/api/conflict/download_templates', methods=['POST'])
def download_marking_templates():
    try:
        data = request.get_json() or {}
        target_year = data.get('year')
        
        default_links = {
            'level3': {
                'dissertation': 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523375',
                'video': 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523377',
                'material': 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523378'
            },
            'level4': {
                'dissertation': 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523382',
                'video': 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523384',
                'material': 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523385'
            }
        }
        
        level3_links = data.get('level3_links', default_links['level3'])
        level4_links = data.get('level4_links', default_links['level4'])
        
        query = db.select(PanelAssignment).join(Project)
        if target_year and target_year != 'all':
            query = query.where(Project.academic_year == target_year)

        assignments = db.session.execute(
            query
            .options(db.joinedload(PanelAssignment.project).joinedload(Project.student))
            .options(db.joinedload(PanelAssignment.panel_member))
        ).scalars().all()
        
        if not assignments:
            return jsonify({"message": "No panel assignments found. Please run Panel Assignment algorithm first."}), 400
        
        pm_students_by_level = {} 
        
        for assignment in assignments:
            pm_id = assignment.panel_member_id
            if pm_id not in pm_students_by_level:
                pm_students_by_level[pm_id] = {'level3': [], 'level4': []}
            
            if assignment.project and assignment.project.student:
                student = assignment.project.student
                project = assignment.project
                course_str = str(project.course).strip().upper() if project.course else ''
                is_level4 = False
                
                if course_str.startswith('COMP') and len(course_str) >= 5:
                    fifth_char = course_str[4]
                    is_level4 = (fifth_char == '4')
                
                level = 'level4' if is_level4 else 'level3'
                
                pm_students_by_level[pm_id][level].append({
                    'student_id': student.student_id,
                    'name': student.name,
                    'surname': student.surname,
                    'course': student.project_course,
                    'project_title': project.title
                })
        
        hidden_ids = db.session.execute(
            db.select(HiddenID, Staff)
            .join(Staff, HiddenID.panel_member_id == Staff.id)
        ).all()
        
        hidden_id_map = {}
        staff_short_name_map = {}
        
        for hidden_id, staff in hidden_ids:
            hidden_id_map[staff.id] = hidden_id.hidden_id_string
            staff_short_name_map[staff.id] = staff.short_name
        
        zip_buffer = BytesIO()
        with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
            for pm_id, level_data in pm_students_by_level.items():
                if pm_id not in hidden_id_map:
                    continue
                    
                hidden_id = hidden_id_map[pm_id]
                short_name = staff_short_name_map.get(pm_id, 'Unknown')
                
                if not level_data['level3'] and not level_data['level4']:
                    continue
                
                output = BytesIO()
                
                wb = Workbook()
                ws = wb.active
                ws.title = "Allocated Projects"
                
                thin_border = Border(
                    left=Side(style='thin'), right=Side(style='thin'), 
                    top=Side(style='thin'), bottom=Side(style='thin')
                )
                grey_fill = PatternFill(start_color='F2F2F2', end_color='F2F2F2', fill_type='solid')
                
                ws['A1'] = 'Marker:'
                ws['B1'] = short_name
                ws['B1'].font = Font(bold=True)
                
                marking_bands = [
                    "[≥80%] Excellent/Outstanding",
                    "[70% - 79%] Very good", 
                    "[60% - 69%] Good",
                    "[50% - 59%] Adequate",
                    "[40% - 49%] Less than adequate",
                    "[30% - 39%] Poor",
                    "[<30%] Very poor"
                ]
                
                dropdown_ws = wb.create_sheet(title="Options")
                for i, band in enumerate(marking_bands, start=1):
                    dropdown_ws.cell(row=i, column=1, value=band)
                dropdown_ws.sheet_state = 'hidden'
                
                headers = [
                    'ID number', 'Surname', 'First name', 'Course', 'Bucket', 'Comments:',
                    'Knowledge and understanding', 'Critical thinking skills', 
                    'Technical achievement', 'Technical writing skills', 'P. Demo'
                ]

                last_level3_row = 0
                last_level4_row = 0
                level4_data_start = None
                
                if level_data['level3']:
                    ws['A3'] = 'LEVEL 3'
                    ws['A3'].font = Font(bold=True)
                    
                    ws['B3'] = 'Dissertations'
                    ws['C3'] = level3_links['dissertation']
                    ws['B4'] = 'Demonstration Videos'
                    ws['C4'] = level3_links['video']
                    ws['B5'] = 'Supplementary Material & Software'
                    ws['C5'] = level3_links['material']
                    
                    ws['H7'] = 'BUCKET MARKING CRITERIA'
                    ws['H7'].font = Font(bold=True)
                    
                    for col_idx, header in enumerate(headers, start=1):
                        cell = ws.cell(row=8, column=col_idx, value=header)
                        cell.font = Font(bold=True)
                        cell.alignment = Alignment(horizontal='center')
                        cell.border = thin_border
                    
                    start_row = 9
                    last_level3_row = start_row + len(level_data['level3']) - 1
                    
                    for idx, student in enumerate(level_data['level3'], start=1):
                        row_num = start_row + idx - 1
                        
                        row_values = [
                            student['student_id'], student['surname'], student['name'], 
                            student['course'], "", "", "", "", "", "", ""
                        ]
                        
                        for col_idx in range(1, 12):
                            cell = ws.cell(row=row_num, column=col_idx)
                            if col_idx <= 4:
                                cell.value = row_values[col_idx-1]
                            cell.border = thin_border
                            if idx % 2 == 0:
                                cell.fill = grey_fill
                    
                    validation_columns = [5, 7, 8, 9, 10]
                    for col in validation_columns:
                        dv = DataValidation(
                            type="list",
                            formula1=f'INDIRECT("Options!$A$1:$A${len(marking_bands)}")',
                            allow_blank=True, showDropDown=False, showErrorMessage=True,
                            errorTitle="Invalid Selection", error="Please select from the dropdown list only",
                            showInputMessage=True, promptTitle="Select Marking Band",
                            prompt="Click the dropdown arrow (▾) to choose a marking band"
                        )
                        col_letter = get_column_letter(col)
                        dv.add(f"{col_letter}{start_row}:{col_letter}{last_level3_row}")
                        ws.add_data_validation(dv)
                
                if level_data['level4']:
                    level4_start_row = last_level3_row + 3 if level_data['level3'] else 3
                    
                    ws.cell(row=level4_start_row, column=1, value='LEVEL 4').font = Font(bold=True)
                    ws.cell(row=level4_start_row, column=2, value='Dissertations')
                    ws.cell(row=level4_start_row, column=3, value=level4_links['dissertation'])
                    ws.cell(row=level4_start_row + 1, column=2, value='Demonstration Videos')
                    ws.cell(row=level4_start_row + 1, column=3, value=level4_links['video'])
                    ws.cell(row=level4_start_row + 2, column=2, value='Supplementary Material & Software')
                    ws.cell(row=level4_start_row + 2, column=3, value=level4_links['material'])
                    
                    ws.cell(row=level4_start_row + 4, column=8, value='BUCKET MARKING CRITERIA').font = Font(bold=True)
                    
                    header_row = level4_start_row + 5
                    for col_idx, header in enumerate(headers, start=1):
                        cell = ws.cell(row=header_row, column=col_idx, value=header)
                        cell.font = Font(bold=True)
                        cell.alignment = Alignment(horizontal='center')
                        cell.border = thin_border
                    
                    level4_data_start = level4_start_row + 6
                    last_level4_row = level4_data_start + len(level_data['level4']) - 1
                    
                    for idx, student in enumerate(level_data['level4'], start=1):
                        row_num = level4_data_start + idx - 1
                        
                        row_values = [
                            student['student_id'], student['surname'], student['name'], 
                            student['course'], "", "", "", "", "", "", ""
                        ]
                        
                        for col_idx in range(1, 12):
                            cell = ws.cell(row=row_num, column=col_idx)
                            if col_idx <= 4:
                                cell.value = row_values[col_idx-1]
                            cell.border = thin_border
                            if idx % 2 == 0:
                                cell.fill = grey_fill
                    
                    validation_columns = [5, 7, 8, 9, 10]
                    for col in validation_columns:
                        dv = DataValidation(
                            type="list",
                            formula1=f'INDIRECT("Options!$A$1:$A${len(marking_bands)}")',
                            allow_blank=True, showDropDown=False, showErrorMessage=True,
                            errorTitle="Invalid Selection", error="Please select from the dropdown list only",
                            showInputMessage=True, promptTitle="Select Marking Band",
                            prompt="Click the dropdown arrow (▾) to choose a marking band"
                        )
                        col_letter = get_column_letter(col)
                        dv.add(f"{col_letter}{level4_data_start}:{col_letter}{last_level4_row}")
                        ws.add_data_validation(dv)
                
                reference_start_row = max(
                    last_level4_row if level_data['level4'] else (last_level3_row if level_data['level3'] else 0),
                    20
                ) + 5
                
                ws.cell(row=reference_start_row, column=1, value="MARKING BANDS REFERENCE:").font = Font(bold=True, color="0000FF")
                for i, band in enumerate(marking_bands, start=1):
                    ws.cell(row=reference_start_row + i, column=1, value=band)
                
                last_used_row = last_level4_row if level_data['level4'] else (last_level3_row if level_data['level3'] else 0)
                
                if last_used_row > 0:
                    level3_start = 9 if level_data['level3'] else None
                    level4_start = level4_data_start if level_data['level4'] else None
                    
                    total_formula_parts = []
                    if level3_start:
                        total_formula_parts.append(f"B{level3_start}:B{last_level3_row}")
                    if level4_start:
                        total_formula_parts.append(f"B{level4_start}:B{last_level4_row}")
                    
                    completed_formula_parts = []
                    if level3_start:
                        completed_formula_parts.append(f"E{level3_start}:E{last_level3_row}")
                    if level4_start:
                        completed_formula_parts.append(f"E{level4_start}:E{last_level4_row}")
                    
                    if total_formula_parts:
                        total_formula_range = ",".join(total_formula_parts)
                        total_row = reference_start_row - 3
                        ws.cell(row=total_row, column=1, value=f'="Total = "&COUNTA({total_formula_range})')
                    
                    if completed_formula_parts:
                        completed_formula_range = ",".join(completed_formula_parts)
                        ws.cell(row=total_row + 1, column=1, value=f'="Completed = "&COUNTA({completed_formula_range})')
                
                for column in ws.columns:
                    max_length = 0
                    column_letter = get_column_letter(column[0].column)
                    for cell in column:
                        try:
                            if len(str(cell.value)) > max_length:
                                max_length = len(str(cell.value))
                        except:
                            pass
                    adjusted_width = min(max_length + 2, 30)
                    ws.column_dimensions[column_letter].width = adjusted_width

                ws.column_dimensions['A'].width = 12  
                ws.column_dimensions['B'].width = 15  
                ws.column_dimensions['C'].width = 15  
                
                target_width = 29
                ws.column_dimensions['E'].width = target_width  # Bucket
                ws.column_dimensions['H'].width = target_width  # Critical Thinking
                ws.column_dimensions['I'].width = target_width  # Tech Achievement
                ws.column_dimensions['J'].width = target_width  # Tech Writing
                
                wb.save(output)
                zip_file.writestr(f'{hidden_id}_Bucket-Marking-Form.xlsx', output.getvalue())
        
        zip_buffer.seek(0)
        return send_file(
            zip_buffer,
            mimetype='application/zip',
            as_attachment=True,
            download_name='marking_templates_excel.zip'
        )
        
    except Exception as e:
        return jsonify({"message": f"Error generating templates: {str(e)}"}), 500

@app.route('/api/panel_assignments/update', methods=['PUT'])
def update_panel_assignment():
    try:
        data = request.get_json()
        project_id = data.get('project_id')
        panel_member_short_names = data.get('panel_member_short_names', [])
        
        if not project_id:
            return jsonify({"message": "Missing project_id"}), 400
        
        db.session.execute(
            db.delete(PanelAssignment).where(PanelAssignment.project_id == project_id)
        )
        
        for i, short_name in enumerate(panel_member_short_names[:3], start=1):
            if short_name and short_name != 'N/A':
                staff = db.session.execute(
                    db.select(Staff).where(Staff.short_name == short_name)
                ).scalar_one_or_none()
                if staff:
                    new_assignment = PanelAssignment(
                        project_id=project_id,
                        panel_member_id=staff.id,
                        assignment_rank=i,
                        is_demo_marker=(i == 1)  
                    )
                    db.session.add(new_assignment)
        
        db.session.commit()
        return jsonify({"message": "Updated successfully"}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Error: {str(e)}"}), 500

@app.route('/api/algorithm/run_hh2_stream', methods=['POST'])
def run_hh2_stream():
    data = request.get_json() or {}
    seed_val = data.get('seed')
    algo_type = data.get('algorithm', 'SA')
    target_year = data.get('year')

    if not target_year:
        return jsonify({"message": "Academic year is required to run the algorithm."}), 400
    
    try:
        runs = int(data.get('runs', 7))
    except ValueError:
        runs = 7

    if seed_val is not None and str(seed_val).strip() != "":
        try:
            base_seed = int(seed_val)
            runs = 1  
        except ValueError:
            return jsonify({"message": "Seed must be an integer."}), 400
    else:
        base_seed = None

    def generate():
        with app.app_context():
            best_global_cost = float('inf')
            best_global_schedule = None
            best_seed = None
            best_engine = None
            run_results = []
            
            try:
                for i in range(runs):
                    current_seed = base_seed if base_seed is not None else random.randint(0, 9999999)
                    random.seed(current_seed)
                    
                    engine = DemoSchedulerEngine(db.session, target_year)
                    
                    for step in engine.run(algo_type):
                        
                        if step["status"] == "progress":
                            base_prog = (i / runs) * 100
                            run_prog = (step["iteration"] / step["total"]) * (100 / runs)
                            overall_prog = base_prog + run_prog
                            
                            payload = {
                                'type': 'progress', 
                                'percent': overall_prog, 
                                'message': f'Run {i+1}/{runs}', 
                                'cost': int(step['cost'])
                            }
                            yield f"data: {json.dumps(payload)}\n\n"
                        
                        elif step["status"] == "complete":
                            run_cost = step["final_cost"]
                            schedule = step["schedule"]
                            
                            run_results.append({"run": i+1, "seed": current_seed, "cost": int(run_cost)})
                            
                            if run_cost < best_global_cost:
                                best_global_cost = run_cost
                                best_global_schedule = schedule
                                best_seed = current_seed
                                best_engine = engine

                        elif step["status"] == "error":
                            yield f"data: {json.dumps({'type': 'error', 'message': step['message']})}\n\n"
                            return

                if best_global_schedule and best_engine:
                    best_engine.save_to_db(best_global_schedule)
                    
                final_payload = {
                    'type': 'done', 
                    'final_cost': int(best_global_cost), 
                    'seed': best_seed, 
                    'all_results': run_results
                }
                yield f"data: {json.dumps(final_payload)}\n\n"
                
            except Exception as e:
                yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"

    return Response(generate(), mimetype='text/event-stream')

@app.route('/api/demo_schedule/results', methods=['GET'])
def get_demo_schedule_results():
    try:
        target_year = request.args.get('year') 
        
        query = db.select(DemoSchedule).join(Project)
        if target_year and target_year != 'all':
            query = query.where(Project.academic_year == target_year)

        results = db.session.execute(
            query 
            .options(db.joinedload(DemoSchedule.project_scheduled).joinedload(Project.student))
            .options(db.joinedload(DemoSchedule.computer))
            .order_by(DemoSchedule.time_slot, DemoSchedule.computer_id)
        ).scalars().all()
        
        output = []
        for r in results:
            sup = db.session.get(Staff, r.supervisor_id)
            dm = db.session.get(Staff, r.demo_marker_id)
            
            output.append({
                'id': r.id,
                'project_id': r.project_id, 
                'time_slot': r.time_slot.strftime('%Y-%m-%d %H:%M'),
                'computer': r.computer.name,
                'project_title': r.project_scheduled.title,
                'student_name': f"{r.project_scheduled.student.name} {r.project_scheduled.student.surname}" if r.project_scheduled.student else "Unassigned",
                'supervisor': sup.short_name if sup else "Unknown",
                'demo_marker': dm.short_name if dm else "Unknown"
            })
        return jsonify({"data": output}), 200
    except Exception as e:
        return jsonify({"message": str(e)}), 500

@app.route('/api/staff/substitutions', methods=['GET'])
def get_substitutions():
    logs = db.session.execute(
        db.select(SubstitutionLog)
        .order_by(SubstitutionLog.timestamp.desc())
    ).scalars().all()
    return jsonify({"data": [l.to_dict() for l in logs]}), 200

@app.route('/api/staff/substitute', methods=['POST'])
def substitute_staff():
    try:
        data = request.get_json()
        unavailable_id = data.get('unavailable_id')
        replacement_mode = data.get('replacement_mode') 
        
        if not unavailable_id: return jsonify({"message": "Unavailable staff ID is required"}), 400
        
        unavailable_staff = db.session.get(Staff, unavailable_id)
        if not unavailable_staff: return jsonify({"message": "Unavailable staff member not found"}), 404

        replacement_staff = None

        if replacement_mode == 'new':
            new_details = data.get('new_person_details', {})
            existing = db.session.execute(db.select(Staff).where((Staff.email == new_details['email']) | (Staff.short_name == new_details['short_name']))).scalar_one_or_none()
            if existing:
                replacement_staff = existing
            else:
                replacement_staff = Staff(
                    name=new_details['name'], surname=new_details['surname'], email=new_details['email'], short_name=new_details['short_name'],
                    is_supervisor=unavailable_staff.is_supervisor, is_panel_marker=unavailable_staff.is_panel_marker
                )
                db.session.add(replacement_staff)
                db.session.flush()
        else:
            rep_id = data.get('replacement_id')
            if int(rep_id) == int(unavailable_id): return jsonify({"message": "Cannot replace person with themselves"}), 400
            replacement_staff = db.session.get(Staff, rep_id)

        unavailable_schedules = db.session.execute(
            db.select(DemoSchedule).where(
                db.or_(
                    DemoSchedule.supervisor_id == unavailable_staff.id,
                    DemoSchedule.demo_marker_id == unavailable_staff.id
                )
            )
        ).scalars().all()

        if not unavailable_schedules:
            return jsonify({"message": f"{unavailable_staff.short_name} has no scheduled demos to transfer."}), 400

        unavailable_times = [s.time_slot for s in unavailable_schedules]
        conflict = db.session.execute(
            db.select(DemoSchedule).where(
                DemoSchedule.time_slot.in_(unavailable_times),
                db.or_(
                    DemoSchedule.supervisor_id == replacement_staff.id,
                    DemoSchedule.demo_marker_id == replacement_staff.id
                )
            )
        ).first()

        if conflict:
            return jsonify({"message": f"Conflict: {replacement_staff.short_name} is already scheduled for a demo at {conflict.time_slot.strftime('%H:%M')} and cannot take over this timetable."}), 409

        modified_schedule_ids = []
        for sched in unavailable_schedules:
            if sched.supervisor_id == unavailable_staff.id:
                sched.supervisor_id = replacement_staff.id
            if sched.demo_marker_id == unavailable_staff.id:
                sched.demo_marker_id = replacement_staff.id
            modified_schedule_ids.append(sched.id)

        new_log = SubstitutionLog(
            original_staff_id=unavailable_staff.id,
            replacement_staff_id=replacement_staff.id,
            moved_project_ids=json.dumps(modified_schedule_ids), 
            moved_panel_ids="[]"
        )
        db.session.add(new_log)

        db.session.commit()
        
        return jsonify({
            "message": f"Successfully updated the timetable! Transferred {len(modified_schedule_ids)} demo slots.",
            "moved_projects": len(modified_schedule_ids),
            "moved_panels": 0
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Error: {str(e)}"}), 500

@app.route('/api/staff/substitutions/<int:log_id>', methods=['DELETE'])
def revert_substitution(log_id):
    try:
        log = db.session.get(SubstitutionLog, log_id)
        if not log:
            return jsonify({"message": "Substitution record not found"}), 404

        original_id = log.original_staff_id
        
        schedule_ids = json.loads(log.moved_project_ids)

        reverted_count = 0

        if schedule_ids:
            schedules = db.session.execute(
                db.select(DemoSchedule).where(DemoSchedule.id.in_(schedule_ids))
            ).scalars().all()
            
            for sched in schedules:
                if sched.supervisor_id == log.replacement_staff_id:
                    sched.supervisor_id = original_id
                    reverted_count += 1
                if sched.demo_marker_id == log.replacement_staff_id:
                    sched.demo_marker_id = original_id
                    reverted_count += 1

        db.session.delete(log)
        db.session.commit()

        return jsonify({"message": f"Reverted successfully. Returned timetable slots to original staff."}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Error reverting: {str(e)}"}), 500

@app.route('/api/demo_schedule/update', methods=['PUT'])
def update_demo_schedule():
    try:
        data = request.get_json()
        schedule_id = data.get('schedule_id') 
        new_sup_short = data.get('new_supervisor')
        new_marker_short = data.get('new_marker')

        if not schedule_id:
            return jsonify({"message": "Missing schedule ID"}), 400

        entry = db.session.get(DemoSchedule, schedule_id)
        if not entry:
            return jsonify({"message": "Schedule entry not found"}), 404

        current_time = entry.time_slot
        
        if new_sup_short and new_sup_short != "Unknown":
            new_sup = db.session.execute(db.select(Staff).where(Staff.short_name == new_sup_short)).scalar_one_or_none()
            if not new_sup:
                return jsonify({"message": f"Supervisor '{new_sup_short}' not found"}), 400
            
            busy_check = db.session.execute(
                db.select(DemoSchedule).where(
                    DemoSchedule.time_slot == current_time,
                    DemoSchedule.id != entry.id,
                    db.or_(
                        DemoSchedule.supervisor_id == new_sup.id,
                        DemoSchedule.demo_marker_id == new_sup.id
                    )
                )
            ).first()
            
            if busy_check:
                return jsonify({"message": f"Constraint Violation: {new_sup_short} is already busy at {current_time.strftime('%H:%M')}"}), 409
            
            entry.supervisor_id = new_sup.id

        if new_marker_short and new_marker_short != "Unknown":
            new_marker = db.session.execute(db.select(Staff).where(Staff.short_name == new_marker_short)).scalar_one_or_none()
            if not new_marker:
                return jsonify({"message": f"Marker '{new_marker_short}' not found"}), 400

            busy_check = db.session.execute(
                db.select(DemoSchedule).where(
                    DemoSchedule.time_slot == current_time,
                    DemoSchedule.id != entry.id,
                    db.or_(
                        DemoSchedule.supervisor_id == new_marker.id,
                        DemoSchedule.demo_marker_id == new_marker.id
                    )
                )
            ).first()
            
            if busy_check:
                return jsonify({"message": f"Constraint Violation: {new_marker_short} is already busy at {current_time.strftime('%H:%M')}"}), 409

            entry.demo_marker_id = new_marker.id

        db.session.commit()
        return jsonify({"message": "Staff updated successfully"}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Server Error: {str(e)}"}), 500

@app.route('/api/schedule/statistics', methods=['GET'])
def get_schedule_statistics():
    try:
        target_year = request.args.get('year') 
        
        query = db.select(DemoSchedule).join(Project)
        if target_year and target_year != 'all':
            query = query.where(Project.academic_year == target_year)
            
        schedule = db.session.execute(query).scalars().all()
        constraints = db.session.get(ConstraintSetting, 1)
        
        if not schedule or not constraints:
            return jsonify({"has_schedule": False}), 200

        slot_duration = timedelta(minutes=constraints.slot_length_minutes)

        day_counts = defaultdict(int)
        staff_timelines = defaultdict(lambda: defaultdict(list))
        
        for s in schedule:
            d_str = s.time_slot.date().isoformat()
            day_counts[d_str] += 1
            staff_timelines[s.demo_marker_id][d_str].append(s.time_slot)
            staff_timelines[s.supervisor_id][d_str].append(s.time_slot)

        all_balances = []
        balance_scores = []
        threshold = constraints.workload_threshold

        for staff_id, days_map in staff_timelines.items():
            total_demos = sum(len(times) for times in days_map.values())
            if total_demos < 2: 
                continue 

            d1_count = len(days_map.get(constraints.demo_day_1.isoformat(), []))
            d2_count = len(days_map.get(constraints.demo_day_2.isoformat(), []))
            
            imbalance = abs(d1_count - d2_count)
            is_unbalanced = False
            score = 1.0
            details = ""
            
            if total_demos <= threshold:
                # Consolidate onto one day (like 3vs0 or 4vs0)
                if d1_count > 0 and d2_count > 0:
                    is_unbalanced = True
                    # Calculate penalty: lower score for more demos on the "extra" day
                    minority_day_count = min(d1_count, d2_count)
                    score = max(0.0, 1.0 - (minority_day_count / float(total_demos)))
                    details = f"{d1_count} vs {d2_count} (Should be consolidated: {total_demos} vs 0)"
            else:
                # Expectation: Balance evenly (like 3vs2 or 3vs3)
                if imbalance > 1:
                    is_unbalanced = True
                    # Calculate penalty based on how far the imbalance is from the ideal (0 or 1)
                    ideal_imbalance = total_demos % 2
                    excess_imbalance = imbalance - ideal_imbalance
                    score = max(0.0, 1.0 - (excess_imbalance / float(total_demos)))
                    
                    ideal_d1 = math.ceil(total_demos / 2)
                    ideal_d2 = math.floor(total_demos / 2)
                    details = f"{d1_count} vs {d2_count} (Should be balanced: ~{ideal_d1} vs {ideal_d2})"
            
            balance_scores.append(score)
            
            if is_unbalanced:
                staff = db.session.get(Staff, staff_id)
                all_balances.append({
                    'staff_name': staff.short_name if staff else f"ID {staff_id}",
                    'score': score,
                    'details': details
                })

        worst_balances_list = sorted(all_balances, key=lambda x: x['score'])
        
        avg_balance = sum(balance_scores) / len(balance_scores) if balance_scores else 1.0

        total_idle_minutes_system_wide = 0
        staff_with_multislot_days = 0 
        all_gaps = []
        
        for staff_id, days_map in staff_timelines.items():
            person_has_multislot_day = False
            max_idle_for_person = 0
            
            for date_str, times in days_map.items():
                if len(times) < 2: continue
                times.sort()
                person_has_multislot_day = True
                
                day_span = (times[-1] + slot_duration) - times[0]
                work_time = len(times) * slot_duration
                idle_time = (day_span - work_time).total_seconds() / 60
                
                total_idle_minutes_system_wide += idle_time
                
                if idle_time > max_idle_for_person:
                    max_idle_for_person = idle_time
            
            if person_has_multislot_day:
                staff_with_multislot_days += 1
            
            if max_idle_for_person > 0:
                staff = db.session.get(Staff, staff_id)
                all_gaps.append({
                    'staff_name': staff.short_name if staff else f"ID {staff_id}",
                    'gap_minutes': int(max_idle_for_person),
                    'details': f"{int(max_idle_for_person)} mins idle"
                })

        worst_gaps_list = sorted(all_gaps, key=lambda x: x['gap_minutes'], reverse=True)

        avg_wait_time = total_idle_minutes_system_wide / staff_with_multislot_days if staff_with_multislot_days > 0 else 0

        return jsonify({
            "has_schedule": True,
            "total_projects": len(schedule),
            "day_distribution": day_counts,
            "workload_balance_score": round(avg_balance * 100, 1),
            "worst_balances": worst_balances_list,
            "gap_stats": {
                "total_idle_minutes": int(total_idle_minutes_system_wide), 
                "avg_wait_time": round(avg_wait_time, 1),
                "worst_gaps": worst_gaps_list
            }
        }), 200

    except Exception as e:
        return jsonify({"message": str(e)}), 500

@app.route('/api/availability/<int:staff_id>', methods=['GET', 'POST'])
def handle_staff_availability(staff_id):
    if request.method == 'GET':
        records = db.session.execute(
            db.select(StaffAvailability).where(StaffAvailability.staff_id == staff_id)
        ).scalars().all()
        return jsonify([r.unavailable_slot.isoformat() for r in records]), 200

    if request.method == 'POST':
        data = request.get_json()
        slots = data.get('unavailable_slots', [])
        
        db.session.execute(db.delete(StaffAvailability).where(StaffAvailability.staff_id == staff_id))
        
        for slot_str in slots:
            dt = datetime.fromisoformat(slot_str.replace("Z", ""))
            db.session.add(StaffAvailability(staff_id=staff_id, unavailable_slot=dt))
            
        try:
            db.session.commit()
            return jsonify({"message": "Availability updated"}), 200
        except Exception as e:
            db.session.rollback()
            return jsonify({"message": str(e)}), 500

@app.route('/api/projects/conflict-matrix', methods=['GET'])
def get_conflict_matrix():
    try:
        projects = db.session.execute(
            db.select(Project)
            .options(db.joinedload(Project.panel_assignments))
            .order_by(Project.id)
        ).unique().scalars().all()
        
        if not projects:
            return jsonify({
                "message": "No projects found.", 
                "density_percentage": 0, 
                "matrix": [], 
                "projects": []
            }), 200

        project_staff_map = {}
        project_details = []
        
        for p in projects:
            staff_set = {p.supervisor_id}
            
            for pa in p.panel_assignments:
                staff_set.add(pa.panel_member_id)
            
            project_staff_map[p.id] = staff_set
            
            project_details.append({
                "id": p.id,
                "title": p.title,
                "display_name": f"Project {p.id}"
            })
            
        n = len(project_details)
        
        matrix = [[0 for _ in range(n)] for _ in range(n)]
        total_conflicts = 0
        
        for i in range(n):
            for j in range(i + 1, n):  # Only check upper triangle to avoid double counting
                p1_id = project_details[i]['id']
                p2_id = project_details[j]['id']
                
                # If the two staff sets intersect, they share at least one person
                if project_staff_map[p1_id].intersection(project_staff_map[p2_id]):
                    matrix[i][j] = 1
                    matrix[j][i] = 1  # Mirror it for the bottom half of the matrix
                    total_conflicts += 1
                    
        total_possible_pairs = (n * (n - 1)) / 2 if n > 1 else 1
        density = (total_conflicts / total_possible_pairs) * 100 if n > 1 else 0
        
        return jsonify({
            "projects": project_details,
            "matrix": matrix,
            "total_projects": n,
            "total_conflicts": total_conflicts,
            "total_possible_pairs": int(total_possible_pairs),
            "density_percentage": round(density, 2)
        }), 200
        
    except Exception as e:
        return jsonify({"message": f"Error calculating conflict matrix: {str(e)}"}), 500

@app.route('/api/timeline', methods=['GET'])
def get_timeline():
    try:
        events = db.session.execute(db.select(TimelineEvent)).scalars().all()
        date_map = {e.event_key: e.event_date for e in events}
        return jsonify(date_map), 200
    except Exception as e:
        return jsonify({"message": f"Error fetching timeline: {str(e)}"}), 500

@app.route('/api/timeline/upload', methods=['POST'])
def upload_timeline():
    try:
        if 'file' not in request.files:
            return jsonify({"message": "No file provided"}), 400
            
        file = request.files['file']
        if file.filename == '':
            return jsonify({"message": "No file selected"}), 400

        stream = io.StringIO(file.stream.read().decode("UTF8"), newline=None)
        csv_reader = csv.DictReader(stream)

        records_processed = 0
        for row in csv_reader:
            key = row.get('Event Key')
            date_val = row.get('Date')
            
            if key and date_val:
                event = db.session.execute(
                    db.select(TimelineEvent).where(TimelineEvent.event_key == key)
                ).scalar_one_or_none()
                
                if event:
                    event.event_date = date_val
                else:
                    new_event = TimelineEvent(event_key=key, event_date=date_val)
                    db.session.add(new_event)
                records_processed += 1

        db.session.commit()
        return jsonify({"message": f"Successfully updated {records_processed} timeline dates!"}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Error processing file: {str(e)}"}), 500

@app.route('/api/system/status', methods=['GET'])
def get_system_status():
    try:
        supervisors_count = db.session.execute(db.select(db.func.count()).select_from(Staff).where(Staff.is_supervisor == True)).scalar()
        panel_markers_count = db.session.execute(db.select(db.func.count()).select_from(Staff).where(Staff.is_panel_marker == True)).scalar()
        students_count = db.session.execute(db.select(db.func.count()).select_from(Student)).scalar()
        projects_count = db.session.execute(db.select(db.func.count()).select_from(Project)).scalar()
        computers_count = db.session.execute(db.select(db.func.count()).select_from(Computer)).scalar()

        missing = []
        if supervisors_count == 0: missing.append("Supervisors")
        if panel_markers_count == 0: missing.append("Panel Markers")
        if students_count == 0: missing.append("Students")
        if projects_count == 0: missing.append("Projects")
        if computers_count == 0: missing.append("Computers")

        return jsonify({
            "all_data_uploaded": len(missing) == 0,
            "missing_datasets": missing
        }), 200
    except Exception as e:
        return jsonify({"message": f"Error checking system status: {str(e)}"}), 500

@app.route('/api/system/years', methods=['GET'])
def get_all_years():
    try:
        p_years = db.session.query(Project.academic_year).distinct().all()
        s_years = db.session.query(Student.academic_year).distinct().all()
        
        combined = set([y[0] for y in p_years if y[0]] + [y[0] for y in s_years if y[0]])
        
        return jsonify(sorted(list(combined), reverse=True)), 200
    except Exception as e:
        return jsonify({"message": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)