import re
import pandas as pd
from database import db
from models import Staff, Computer, Student, Project, HiddenID, PanelAssignment

# TODO: rewrite the old csv_reader functions to use pandas like the ones below. 

def process_supervisor_csv(csv_reader):
    records_processed = 0
    errors = []
    
    for row_num, row in enumerate(csv_reader, 2):
        try:
            name = row.get('Name')
            surname = row.get('Surname')
            email = row.get('Email')
            short_name = row.get('Short Name')
            
            #fail  if not matching template
            if not all([name, surname, email, short_name]):
                errors.append(f"Row {row_num}: Missing required fields")
                continue
            
            existing_staff = db.session.execute(
                db.select(Staff).where(
                    (Staff.email == email) | (Staff.short_name == short_name)
                )
            ).scalar_one_or_none()
            
            if existing_staff:
                existing_staff.is_supervisor = True
            else:
                new_staff = Staff(
                    name=name,
                    surname=surname,
                    email=email,
                    short_name=short_name,
                    is_supervisor=True,
                    is_panel_marker=False
                )
                db.session.add(new_staff)
            
            records_processed += 1
            
        except Exception as e:
            errors.append(f"Row {row_num}: {str(e)}")
    
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        errors.append(f"Database error: {str(e)}")
    
    return records_processed, errors

def process_computer_csv(csv_reader):
    records_processed = 0
    errors = []
    
    for row_num, row in enumerate(csv_reader, 2): 
        try:

            #incase anyone changes the template to capital n
            name = row.get('name') or row.get('Name')
            
            if not name:
                errors.append(f"Row {row_num}: Missing computer name")
                continue
            
            existing_computer = db.session.execute(
                db.select(Computer).where(Computer.name == name)
            ).scalar_one_or_none()
            
            if existing_computer:
                errors.append(f"Row {row_num}: Computer '{name}' already exists")
                continue
            
            new_computer = Computer(name=name)
            db.session.add(new_computer)
            records_processed += 1
            
        except Exception as e:
            errors.append(f"Row {row_num}: {str(e)}")
    
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        errors.append(f"Database error: {str(e)}")
    
    return records_processed, errors

def process_panel_marker_csv(csv_reader):
    records_processed = 0
    errors = []
    
    for row_num, row in enumerate(csv_reader, 2):
        try:

            name = row.get('Name') 
            surname = row.get('Surname') 
            email = row.get('Email') 
            short_name = row.get('Short Name') 
            
            if not all([name, surname, email, short_name]):
                errors.append(f"Row {row_num}: Missing required fields")
                continue
            
            existing_staff = db.session.execute(
                db.select(Staff).where(
                    (Staff.email == email) | (Staff.short_name == short_name)
                )
            ).scalar_one_or_none()
            
            if existing_staff:
                existing_staff.is_panel_marker = True
            else:
                new_staff = Staff(
                    name=name,
                    surname=surname,
                    email=email,
                    short_name=short_name,
                    is_supervisor=False,
                    is_panel_marker=True
                )
                db.session.add(new_staff)
            
            records_processed += 1
            
        except Exception as e:
            errors.append(f"Row {row_num}: {str(e)}")
    
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        errors.append(f"Database error: {str(e)}")
    
    return records_processed, errors

def process_student_csv(csv_reader, course_code='COMP4027',academic_year='2025/2026'):
    records_processed = 0
    errors = []
    
    for row_num, row in enumerate(csv_reader, 2):
        try:
            student_id = row.get('Student ID') 
            name = row.get('Name') 
            surname = row.get('Surname') 
            email = row.get('Email')
            
            if not all([student_id, name, surname, email]):
                errors.append(f"Row {row_num}: Missing required fields")
                continue
            
            existing_student = db.session.execute(
                db.select(Student).where(
                    # Wrap the ID/Email check in an OR, and require the academic_year to match, prevents a student 
                    # from not being accepted if they retake a year or take a project module in two years
                    db.and_(
                        db.or_(Student.student_id == student_id, Student.email == email),
                        Student.academic_year == academic_year
                    )
                )
            ).scalar_one_or_none()
            
            if existing_student:
                errors.append(f"Row {row_num}: Student with ID '{student_id}' or email '{email}' already exists in {academic_year}")
                continue
            
            new_student = Student(
                student_id=student_id,
                name=name,
                surname=surname,
                email=email,
                project_course=course_code,
                academic_year=academic_year
            )
            
            db.session.add(new_student)
            records_processed += 1
            
        except Exception as e:
            errors.append(f"Row {row_num}: {str(e)}")
    
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        errors.append(f"Database error: {str(e)}")
    
    return records_processed, errors

def process_project_csv(csv_reader, academic_year):
    records_processed = 0
    errors = []
    
    supervisor_count = db.session.execute(db.select(db.func.count()).select_from(Staff).where(Staff.is_supervisor == True)).scalar()
    student_count = db.session.execute(db.select(db.func.count()).select_from(Student)).scalar()

    #fail fast error message 
    if supervisor_count == 0 or student_count == 0:
        missing = []
        if supervisor_count == 0: missing.append("Supervisors")
        if student_count == 0: missing.append("Students")
        errors.append(f"Prerequisite Data Missing: You must upload {', '.join(missing)} before you can upload Projects.")
        return records_processed, errors

    if not re.match(r'^\d{4}/\d{4}$', academic_year):
        errors.append(f"Invalid academic year format: {academic_year}. Expected format: YYYY/YYYY")
        return records_processed, errors
    
    #code from before the new global academic year refactor
    year1, year2 = academic_year.split('/')
    if int(year2) != int(year1) + 1:
        errors.append(f"Invalid academic year: {academic_year}. Second year must be one higher than first year.")
        return records_processed, errors

    missing_supervisors = set()
    missing_students = set()
    general_errors = []

    for row_num, row in enumerate(csv_reader, 2): 
        try:
            signup_sheet = row.get('SignupSheet', '').strip()
            session_title = row.get('Session title', '').strip()
            student_id = row.get('ID number', '').strip()

            if not all([signup_sheet, session_title, student_id]):
                general_errors.append(f"Row {row_num}: Missing required fields (SignupSheet, Session title, or ID number)")
                continue

            if "'s Availability" not in signup_sheet:
                general_errors.append(f"Row {row_num}: Invalid SignupSheet format. Expected format: 'Name's Availability'")
                continue
            
            supervisor_short_name = signup_sheet.split("'s Availability")[0].strip()
            if not supervisor_short_name:
                general_errors.append(f"Row {row_num}: Could not extract supervisor name")
                continue

            supervisor = db.session.execute(
                db.select(Staff).where(
                    (Staff.short_name == supervisor_short_name) & 
                    (Staff.is_supervisor == True)
                )
            ).scalar_one_or_none()
            
            if not supervisor:
                missing_supervisors.add(supervisor_short_name)
                continue

            student = db.session.execute(
                db.select(Student).where(
                    (Student.student_id == student_id) & 
                    (Student.academic_year == academic_year)
                )
            ).scalar_one_or_none()
            
            if not student:
                missing_students.add(student_id)
                continue

            if student.project_id is not None:
                general_errors.append(f"Row {row_num}: Student '{student_id}' is already assigned to a project.")
                continue

            # Check for duplicate project (same title + same supervisor + SAME YEAR)
            existing_project = db.session.execute(
                db.select(Project).where(
                    (Project.title == session_title) & 
                    (Project.supervisor_id == supervisor.id) &
                    (Project.academic_year == academic_year)
                )
            ).scalar_one_or_none()
            
            if existing_project:
                general_errors.append(f"Row {row_num}: Project '{session_title}' with supervisor '{supervisor_short_name}' already exists. Skipped.")
                continue

            new_project = Project(
                title=session_title,
                course=student.project_course, 
                academic_year=academic_year,
                supervisor_id=supervisor.id
            )
            
            db.session.add(new_project)
            db.session.flush()  
            
            student.project_id = new_project.id
            records_processed += 1
            
        except Exception as e:
            general_errors.append(f"Row {row_num}: {str(e)}")
    
    #returns clear and descriptive errors telling the user exactly what is wrong
    if missing_supervisors:
        sup_list = list(missing_supervisors)
        errors.append(f"Missing Supervisors ({len(sup_list)}): {', '.join(sup_list[:4])}{' and others' if len(sup_list) > 4 else ''}. Please add them first.")
        
    if missing_students:
        stu_list = list(missing_students)
        errors.append(f"Missing Students ({len(stu_list)}): IDs {', '.join(stu_list[:4])}{' and others' if len(stu_list) > 4 else ''}. Please add them first.")

    errors.extend(general_errors[:5])
    if len(general_errors) > 5:
        errors.append(f"... and {len(general_errors) - 5} other formatting errors.")

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        errors.append(f"Database error: {str(e)}")
    
    return records_processed, errors

def generate_supervisor_oriented_file(nottingham_df, moodle_df, course_code):
    output_data = []
    error_rows = []
    
    nottingham_df = nottingham_df.astype(str).replace('nan', '').replace('NaN', '')
    moodle_df = moodle_df.astype(str).replace('nan', '').replace('NaN', '')
    
    for index, moodle_row in moodle_df.iterrows():
        try:
            email = str(moodle_row.get('Email address', '')).strip().lower()
            if not email or '@' not in email or email == 'nan':
                error_rows.append(f"Row {index+2}: Invalid or missing email address: '{email}'")
                continue
                
            username = email.split('@')[0]
            
            student_id_raw = moodle_row.get('ID number', '')
            student_id = str(student_id_raw).strip()
            
            if student_id.endswith('.0'):
                student_id = student_id[:-2]
            if student_id == 'nan' or not student_id:
                error_rows.append(f"Row {index+2}: Missing student ID")
                continue
            
            nottingham_df_clean = nottingham_df.copy()
            nottingham_df_clean['Student ID'] = nottingham_df_clean['Student ID'].apply(
                lambda x: x[:-2] if str(x).endswith('.0') else str(x)
            )
            
            matching_student = nottingham_df_clean[
                (nottingham_df_clean['Student ID'] == student_id) & 
                (nottingham_df_clean['Email'].str.strip().str.lower() == email)
            ]
            
            if matching_student.empty:
                matching_student = nottingham_df_clean[
                    (nottingham_df_clean['Student ID'].str.strip() == student_id.strip()) & 
                    (nottingham_df_clean['Email'].str.strip().str.lower() == email.strip())
                ]
                
            if matching_student.empty:
                error_rows.append(f"Row {index+2}: No matching student found with ID '{student_id}' AND email '{email}' in Nottingham Hub file")
                continue
            
            student_row = matching_student.iloc[0]
            
            firstname = str(student_row.get('First Name', '')).strip()
            lastname = str(student_row.get('Surname', '')).strip()
            
            if not firstname or not lastname or firstname == 'nan' or lastname == 'nan':
                error_rows.append(f"Row {index+2}: Missing first name or surname in UoN Hub data for student {student_id}")
                continue
            
            signup_sheet = str(moodle_row.get('SignupSheet', ''))
            if "'s Availability" in signup_sheet:
                group = signup_sheet.split("'s Availability")[0].strip()
            else:
                error_rows.append(f"Row {index+2}: Invalid SignupSheet format. Expected format: 'Name's Availability'")
                continue
            
            output_row = {
                'username': username,
                'password': 'x',
                'firstname': firstname,
                'lastname': lastname,
                'email': email.strip(),
                'auth': 'ldap',
                'course1': course_code,
                'group1': group
            }
            
            output_data.append(output_row)
            
        except Exception as e:
            error_rows.append(f"Row {index+2}: Error processing - {str(e)}")
            continue
    
    success_count = len(output_data)
    return pd.DataFrame(output_data), error_rows, success_count

def generate_panel_marker_oriented_file(nottingham_df, moodle_df, course_code,target_year):
    output_data = []
    error_rows = []
    
    nottingham_df = nottingham_df.astype(str).replace('nan', '').replace('NaN', '')
    moodle_df = moodle_df.astype(str).replace('nan', '').replace('NaN', '')
    
    nottingham_df['Student ID'] = nottingham_df['Student ID'].apply(
        lambda x: x[:-2] if str(x).endswith('.0') else str(x)
    )
    moodle_df['ID number'] = moodle_df['ID number'].apply(
        lambda x: x[:-2] if str(x).endswith('.0') else str(x)
    )
    
    try:
        assignment_count = db.session.execute(
            db.select(db.func.count(PanelAssignment.id))
            .join(Project)
            .where(Project.academic_year == target_year)
        ).scalar()
        
        if assignment_count == 0:
            error_rows.append("Error: No panel marker assignments found in database. Please run Panel Assignment algorithm first.")
            return pd.DataFrame(), error_rows, 0
            
    except Exception as e:
        error_rows.append(f"Error checking panel assignments: {str(e)}")
        return pd.DataFrame(), error_rows, 0
    
    try:
        query = (
            db.select(Student.student_id, HiddenID.hidden_id_string)
            .select_from(Student)
            .join(Project, Student.project_id == Project.id)
            .join(PanelAssignment, Project.id == PanelAssignment.project_id)
            .join(HiddenID, PanelAssignment.panel_member_id == HiddenID.panel_member_id)
            .where(Student.student_id.isnot(None))
        )
        
        if target_year and target_year != 'all':
            query = query.where(Project.academic_year == target_year)
            query = query.where(Student.academic_year == target_year)

        student_assignments = db.session.execute(query).all()
        
        student_hidden_ids = {}
        for student_id, hidden_id in student_assignments:
            clean_student_id = str(student_id)
            if clean_student_id.endswith('.0'):
                clean_student_id = clean_student_id[:-2]
                
            if clean_student_id not in student_hidden_ids:
                student_hidden_ids[clean_student_id] = []
            student_hidden_ids[clean_student_id].append(hidden_id)
        
    except Exception as e:
        error_rows.append(f"Error fetching panel assignments from database: {str(e)}")
        return pd.DataFrame(), error_rows, 0
    
    for index, moodle_row in moodle_df.iterrows():
        try:
            email = str(moodle_row.get('Email address', '')).strip().lower()
            if not email or '@' not in email or email == 'nan':
                error_rows.append(f"Row {index+2}: Invalid or missing email address")
                continue
                
            username = email.split('@')[0]
            student_id = str(moodle_row.get('ID number', '')).strip()
            
            if student_id == 'nan' or not student_id:
                error_rows.append(f"Row {index+2}: Missing student ID")
                continue
            
            matching_student = nottingham_df[
                (nottingham_df['Student ID'].str.strip() == student_id) & 
                (nottingham_df['Email'].str.strip().str.lower() == email)
            ]
            
            if matching_student.empty:
                error_rows.append(f"Row {index+2}: No matching student found with ID '{student_id}' AND email '{email}' in Nottingham Hub file")
                continue
            
            student_row = matching_student.iloc[0]
            
            firstname = str(student_row.get('First Name', '')).strip()
            lastname = str(student_row.get('Surname', '')).strip()
            
            if not firstname or not lastname or firstname == 'nan' or lastname == 'nan':
                error_rows.append(f"Row {index+2}: Missing first name or surname in UoN Hub data for student {student_id}")
                continue
            
            hidden_id_list = student_hidden_ids.get(student_id, [])
            
            if not hidden_id_list:
                error_rows.append(f"Row {index+2}: No panel marker assignments found for student {student_id}")
                continue
            
            for hidden_id in hidden_id_list[:3]:
                output_row = {
                    'username': username,
                    'password': 'x',
                    'firstname': firstname,
                    'lastname': lastname,
                    'email': email,
                    'auth': 'ldap',
                    'course1': course_code,
                    'group1': hidden_id
                }
                
                output_data.append(output_row)
            
        except Exception as e:
            error_rows.append(f"Row {index+2}: Error processing - {str(e)}")
            continue
    
    success_count = len(output_data)    
    return pd.DataFrame(output_data), error_rows, success_count

def get_bucket_range(bucket_str):
    if not isinstance(bucket_str, str):
        return None, None
    
    bucket_str = (bucket_str
                  .replace('≥', '>=')
                  .replace('≤', '<=')
                  .replace('–', '-')  
                  .replace('—', '-')  
                  .strip())
    
    if '[>=80%]' in bucket_str or '>=80%' in bucket_str:
        return 80.0, 100.0
    elif '[<30%]' in bucket_str:
        return 0.0, 29.9
    
    match = re.search(r'\[(\d+\.?\d*)%\s*[-]\s*(\d+\.?\d*)%\]', bucket_str)
    if match:
        return float(match.group(1)), float(match.group(2))
    
    match = re.search(r'(\d+\.?\d*)%\s*[-]\s*(\d+\.?\d*)%', bucket_str)
    if match:
        return float(match.group(1)), float(match.group(2))
    
    match = re.search(r'(\d+\.?\d*)%', bucket_str)
    if match:
        val = float(match.group(1))
        return val, val
    
    return None, None