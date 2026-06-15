import json
from datetime import datetime, timedelta
from database import db

class ConstraintSetting(db.Model):

    __tablename__ = 'constraint_setting'
    id = db.Column(db.Integer, primary_key=True)
    system_academic_year = db.Column(db.String(9), default='2025/2026', nullable=False)
    demo_start_time = db.Column(db.Time, default=datetime.strptime('10:00', '%H:%M').time(), nullable=False)
    demo_end_time = db.Column(db.Time, default=datetime.strptime('16:00', '%H:%M').time(), nullable=False)
    break_start_time = db.Column(db.Time, default=datetime.strptime('12:00', '%H:%M').time(), nullable=False)
    break_end_time = db.Column(db.Time, default=datetime.strptime('13:00', '%H:%M').time(), nullable=False)
    slot_length_minutes = db.Column(db.Integer, default=30, nullable=False)
    max_parallel_sessions = db.Column(db.Integer, default=10, nullable=False)
    workload_threshold = db.Column(db.Integer, default=4, nullable=False)
    sa_initial_temperature = db.Column(db.Float, default=8000.0, server_default='8000.0', nullable=False)
    sa_cooling_rate = db.Column(db.Float, default=0.998, server_default='0.998', nullable=False)
    sa_iterations = db.Column(db.Integer, default=7000, server_default='7000', nullable=False)
    gd_water_level_multiplier = db.Column(db.Float, default=1.05, server_default='1.05', nullable=False)
    gd_iterations = db.Column(db.Integer, default=7000, server_default='7000', nullable=False)
    demo_day_1 = db.Column(db.Date, default=datetime.now().date(), nullable=False)
    demo_day_2 = db.Column(db.Date, default=(datetime.now() + timedelta(days=1)).date(), nullable=False)
    
    def to_dict(self):
        return {
            'id': self.id,
            'system_academic_year': self.system_academic_year,
            'demo_start_time': self.demo_start_time.strftime('%H:%M') if self.demo_start_time else None,
            'demo_end_time': self.demo_end_time.strftime('%H:%M') if self.demo_end_time else None,
            'break_start_time': self.break_start_time.strftime('%H:%M') if self.break_start_time else None,
            'break_end_time': self.break_end_time.strftime('%H:%M') if self.break_end_time else None,
            'slot_length_minutes': self.slot_length_minutes,
            'max_parallel_sessions': self.max_parallel_sessions,
            'workload_threshold': self.workload_threshold,
            'demo_day_1': self.demo_day_1.isoformat() if self.demo_day_1 else None,
            'demo_day_2': self.demo_day_2.isoformat() if self.demo_day_2 else None,
            'sa_initial_temperature': self.sa_initial_temperature,
            'sa_cooling_rate': self.sa_cooling_rate,
            'sa_iterations': self.sa_iterations,
            'gd_water_level_multiplier': self.gd_water_level_multiplier,
            'gd_iterations': self.gd_iterations,
        }

class Staff(db.Model):
    
    __tablename__ = 'staff'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), nullable=False)
    surname = db.Column(db.String(50), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    short_name = db.Column(db.String(30), unique=True, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_supervisor = db.Column(db.Boolean, default=False)
    is_panel_marker = db.Column(db.Boolean, default=False)
    supervised_projects = db.relationship('Project', backref='supervisor', lazy=True)
    hidden_id_obj = db.relationship('HiddenID', backref='staff', uselist=False, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'surname': self.surname,
            'email': self.email,
            'short_name': self.short_name,
            'is_supervisor': self.is_supervisor,
            'is_panel_marker': self.is_panel_marker,
            'is_active': self.is_active,
        }

class TimelineEvent(db.Model):
    __tablename__ = 'timeline_event'
    id = db.Column(db.Integer, primary_key=True)
    event_key = db.Column(db.String(50), unique=True, nullable=False)
    event_date = db.Column(db.String(50), nullable=False)

class Student(db.Model):
    __tablename__ = 'student'
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.String(10), nullable=False) 
    name = db.Column(db.String(50), nullable=False)
    surname = db.Column(db.String(50), nullable=False)
    email = db.Column(db.String(120), nullable=False)     
    project_course = db.Column(db.String(20))
    academic_year = db.Column(db.String(9), nullable=False, default='2025/2026')
    project_id = db.Column(db.Integer, db.ForeignKey('project.id'), unique=True, nullable=True)
    project = db.relationship('Project', backref=db.backref('student', uselist=False))

    __table_args__ = (
        db.UniqueConstraint('student_id', 'academic_year', name='_student_year_uc'),
        db.UniqueConstraint('email', 'academic_year', name='_email_year_uc'),
    )

    def to_dict(self, include_project_details=False):
        data = {
            'id': self.id,
            'student_id': self.student_id,
            'name': self.name,
            'surname': self.surname,
            'email': self.email,
            'project_course': self.project_course,
            'academic_year': self.academic_year,
            'project_id': self.project_id
        }
        if include_project_details and self.project:
            data['project_title'] = self.project.title
        return data

class Project(db.Model):
    __tablename__ = 'project'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    course = db.Column(db.String(20))
    academic_year = db.Column(db.String(9), default='2025/2026') 
    supervisor_id = db.Column(db.Integer, db.ForeignKey('staff.id'), nullable=False)
    panel_assignments = db.relationship('PanelAssignment', backref='project', lazy=True)
    demo_schedule = db.relationship('DemoSchedule', backref='project_scheduled', uselist=False)

    def to_dict(self, include_student_details=False):
        data = {
            'id': self.id,
            'title': self.title,
            'course': self.course,
            'academic_year': self.academic_year,
            'supervisor_id': self.supervisor_id,
            'supervisor_short_name': self.supervisor.short_name if self.supervisor else None,
        }
        if include_student_details and self.student:
            data['student_id'] = self.student.student_id
            data['student_name'] = f"{self.student.name} {self.student.surname}"
        return data

class Computer(db.Model):
    __tablename__ = 'computer'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    scheduled_demos = db.relationship('DemoSchedule', backref='computer', lazy=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'is_active': self.is_active,
        }


# --- Relationship Models  ---

class HiddenID(db.Model):
    __tablename__ = 'hidden_id'
    id = db.Column(db.Integer, primary_key=True)
    hidden_id_string = db.Column(db.String(15), unique=True, nullable=False)
    panel_member_id = db.Column(db.Integer, db.ForeignKey('staff.id', ondelete='CASCADE'), unique=True, nullable=False)

class PanelAssignment(db.Model):
    __tablename__ = 'panel_assignment'
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('project.id'), nullable=False)
    panel_member_id = db.Column(db.Integer, db.ForeignKey('staff.id', ondelete='CASCADE'), nullable=False)
    is_demo_marker = db.Column(db.Boolean, default=False)
    assignment_rank = db.Column(db.Integer, nullable=False)
    panel_member = db.relationship('Staff')

class DemoSchedule(db.Model):
    __tablename__ = 'demo_schedule'
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('project.id'), unique=True, nullable=False)
    supervisor_id = db.Column(db.Integer, db.ForeignKey('staff.id'), nullable=False)
    demo_marker_id = db.Column(db.Integer, db.ForeignKey('staff.id'), nullable=False)
    computer_id = db.Column(db.Integer, db.ForeignKey('computer.id'), nullable=False)
    time_slot = db.Column(db.DateTime, nullable=False)

class StaffAvailability(db.Model):
    __tablename__ = 'staff_availability'
    id = db.Column(db.Integer, primary_key=True)
    staff_id = db.Column(db.Integer, db.ForeignKey('staff.id'), nullable=False)
    unavailable_slot = db.Column(db.DateTime, nullable=False)

class SubstitutionLog(db.Model):
    __tablename__ = 'substitution_log'
    id = db.Column(db.Integer, primary_key=True)
    original_staff_id = db.Column(db.Integer, db.ForeignKey('staff.id'), nullable=False)
    replacement_staff_id = db.Column(db.Integer, db.ForeignKey('staff.id'), nullable=False)
    moved_project_ids = db.Column(db.Text, default="[]") 
    moved_panel_ids = db.Column(db.Text, default="[]")
    timestamp = db.Column(db.DateTime, default=datetime.now)
    original_staff = db.relationship('Staff', foreign_keys=[original_staff_id])
    replacement_staff = db.relationship('Staff', foreign_keys=[replacement_staff_id])

    def to_dict(self):
        return {
            'id': self.id,
            'original_name': f"{self.original_staff.name} {self.original_staff.surname}",
            'replacement_name': f"{self.replacement_staff.name} {self.replacement_staff.surname}",
            'timestamp': self.timestamp.strftime('%Y-%m-%d %H:%M'),
            'project_count': len(json.loads(self.moved_project_ids)),
            'panel_count': len(json.loads(self.moved_panel_ids))
        }