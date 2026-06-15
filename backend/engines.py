import random
import math
from datetime import datetime, timedelta
from collections import defaultdict
from database import db
from models import Project, Staff, PanelAssignment, HiddenID, ConstraintSetting, StaffAvailability, DemoSchedule, Computer

class PanelAssignmentEngine:
    def __init__(self, session, target_year):
        self.session = session
        self.target_year = target_year

    def load_problem_data(self):
        self.projects = self.session.execute(
            db.select(Project)
            .where(Project.student != None)
            .where(Project.academic_year == self.target_year)
            .options(db.joinedload(Project.supervisor))
            .options(db.joinedload(Project.student))
        ).scalars().all()

        self.panel_markers = self.session.execute(
            db.select(Staff).where(Staff.is_panel_marker == True)
        ).scalars().all()
        
        # Validation checks
        if not self.projects:
            raise ValueError("No paired projects found. Please complete Student/Project pairing.")
        if not self.panel_markers:
            raise ValueError("No panel markers designated. Please update staff roles.")
        if len(self.panel_markers) < 3:
            raise ValueError("Need at least 3 panel markers for assignment.")
        return True

    def generate_base_pattern(self):
        n_markers = len(self.panel_markers)
        pm_ids = [pm.id for pm in self.panel_markers]
        
        max_attempts = 100
        for attempt in range(max_attempts):
            col1 = pm_ids.copy()
            col2 = pm_ids.copy()
            col3 = pm_ids.copy()
            
            random.shuffle(col1)
            random.shuffle(col2)
            random.shuffle(col3)
            
            valid = True
            for i in range(n_markers):
                if col1[i] == col2[i] or col1[i] == col3[i] or col2[i] == col3[i]:
                    valid = False
                    break
            
            if valid:
                base_assignments = {}
                for i in range(n_markers):
                    base_assignments[i] = [col1[i], col2[i], col3[i]]
                return base_assignments
        
        # If we can't find perfect pattern, use simpler approach - this approach doesnt statisfy unique constraint 
        # but there is no other option if no unique configurations can be found
        return self.generate_fallback_pattern()

    def generate_fallback_pattern(self):
        n_markers = len(self.panel_markers)
        pm_ids = [pm.id for pm in self.panel_markers]
        
        base_assignments = {}
        for i in range(n_markers):
            available = pm_ids.copy()
            random.shuffle(available)
            base_assignments[i] = available[:3]
        
        return base_assignments

    def resolve_supervisor_conflicts(self, assignments):
        resolved_assignments = assignments.copy()
        conflicts_resolved = 0
        
        for project_id, panel_markers in resolved_assignments.items():
            project = next((p for p in self.projects if p.id == project_id), None)
            if not project:
                continue
                
            supervisor_id = project.supervisor_id
            
            for i, marker_id in enumerate(panel_markers):
                if marker_id == supervisor_id:
                    replacement_found = False
                    for other_project_id, other_markers in resolved_assignments.items():
                        if other_project_id == project_id:
                            continue
                            
                        other_project = next((p for p in self.projects if p.id == other_project_id), None)
                        if not other_project:
                            continue
                            
                        for j, other_marker_id in enumerate(other_markers):
                            # Can we swap? need to check constraints:
                            # 1. Other marker shouldn't be supervisor of current project
                            # 2. Current marker shouldn't be supervisor of other project
                            # 3. Other marker shouldn't already be in current project
                            # 4. Current marker shouldn't already be in other project
                            if (other_marker_id != supervisor_id and
                                marker_id != other_project.supervisor_id and
                                other_marker_id not in panel_markers and
                                marker_id not in other_markers):
                                
                                resolved_assignments[project_id][i] = other_marker_id
                                resolved_assignments[other_project_id][j] = marker_id
                                conflicts_resolved += 1
                                replacement_found = True
                                break
                        
                        if replacement_found:
                            break
                    
                    if not replacement_found:
                        print(f"Warning: Could not resolve conflict for project {project_id}")
        
        return resolved_assignments

    def run_assignment(self):
        try:
            self.load_problem_data()
        except ValueError as e:
            return False, {"message": f"Prerequisite Check Failed: {str(e)}"}
        
        n_markers = len(self.panel_markers)
        n_projects = len(self.projects)
        
        base_assignments = self.generate_base_pattern()
        
        assignments = {}
        for i, project in enumerate(self.projects):
            pattern_index = i % n_markers
            assignments[project.id] = base_assignments[pattern_index].copy()
        
        assignments = self.resolve_supervisor_conflicts(assignments)
        
        self.save_assignments_to_db(assignments)
        
        workload_stats = self.calculate_workload_stats(assignments)
        
        message = (
            f"Panel assignment completed successfully! "
            f"Assigned {len(assignments)} projects. "
            f"Workload: avg={workload_stats['avg']:.1f}, min={workload_stats['min']}, max={workload_stats['max']}"
        )
        
        return True, {"message": message, "workload_stats": workload_stats}

    def calculate_workload_stats(self, assignments):
        workload = {}
        for project_assignments in assignments.values():
            for marker_id in project_assignments:
                workload[marker_id] = workload.get(marker_id, 0) + 1
        
        workloads = list(workload.values())
        avg_workload = sum(workloads) / len(workloads) if workloads else 0
        min_workload = min(workloads) if workloads else 0
        max_workload = max(workloads) if workloads else 0
        
        return {
            'avg': avg_workload,
            'min': min_workload,
            'max': max_workload,
            'distribution': workload
        }

    def save_assignments_to_db(self, assignments):
        
        projects_in_year = db.select(Project.id).where(Project.academic_year == self.target_year)
        self.session.execute(db.delete(PanelAssignment).where(PanelAssignment.project_id.in_(projects_in_year)))
        
        all_pm_ids = {pm.id for pm in self.panel_markers}

        assignment_count = 0
        for project_id, pm_list in assignments.items():
            project = next((p for p in self.projects if p.id == project_id), None)
            if not project:
                continue
                
            for rank, pm_id in enumerate(pm_list):
                marker = next((pm for pm in self.panel_markers if pm.id == pm_id), None)
                if not marker:
                    continue
                
                new_assignment = PanelAssignment(
                    project_id=project_id,
                    panel_member_id=pm_id,
                    assignment_rank=rank + 1,
                    is_demo_marker=(rank == 0)
                )
                self.session.add(new_assignment)
                all_pm_ids.add(pm_id)
                assignment_count += 1

        sorted_pm_ids = sorted(list(all_pm_ids))
        
        existing_hids = self.session.execute(db.select(HiddenID)).scalars().all()
        existing_staff_with_hids = {hid.panel_member_id for hid in existing_hids}
        
        next_index = len(existing_hids) + 1
        hidden_id_count = 0
        
        for pm_id in sorted_pm_ids:
            # only creates a new Hidden ID if they don't already have one
            if pm_id not in existing_staff_with_hids:
                hidden_id_string = f"ZZZ_PM-{next_index:03d}"
                
                new_hidden_id = HiddenID(
                    panel_member_id=pm_id,
                    hidden_id_string=hidden_id_string
                )
                self.session.add(new_hidden_id)
                next_index += 1
                hidden_id_count += 1
        
        self.session.commit()
        return True
    

class DemoSchedulerEngine:
    def __init__(self, session, target_year):
        self.session = session
        self.target_year = target_year
        self.constraints = session.get(ConstraintSetting, 1)
        if not self.constraints:
            raise ValueError("Constraints not configured.")
        
        self.projects = self.session.execute(db.select(Project).where(Project.academic_year == self.target_year)).scalars().all()

        all_computers = self.session.execute(db.select(Computer)).scalars().all()
        max_sessions = self.constraints.max_parallel_sessions
        self.computers = all_computers[:max_sessions]

        panel_assignments = self.session.execute(
            db.select(PanelAssignment)
            .join(Project)
            .where(PanelAssignment.is_demo_marker == True)
            .where(Project.academic_year == self.target_year)
        ).scalars().all()

        self.projects_map = {p.id: p for p in self.projects}
        self.demo_markers_map = {pa.project_id: pa.panel_member_id for pa in panel_assignments}
        self.computer_ids = [c.id for c in self.computers]
        self.valid_slots = self._generate_valid_slots()
        
        self.availability_constraints = defaultdict(set)
        unavailable_records = self.session.execute(db.select(StaffAvailability)).scalars().all()
        for r in unavailable_records:
            self.availability_constraints[r.staff_id].add(r.unavailable_slot)

        self.operators = ['magnetic_move', 'repair_gap', 'consolidate_day', 'repair_heavy_balance']
        self.op_weights = {op: 1.0 for op in self.operators} 
        self.op_scores = {op: 0 for op in self.operators}
        self.op_counts = {op: 0 for op in self.operators}
        self.reaction_factor = 0.5  # How fast it learns (0.0 = never, 1.0 = instant)
        self.segment_length = 50 

    def _generate_valid_slots(self):
        slots = []
        days = [self.constraints.demo_day_1, self.constraints.demo_day_2]
        start, end = self.constraints.demo_start_time, self.constraints.demo_end_time
        break_start, break_end = self.constraints.break_start_time, self.constraints.break_end_time
        slot_len = self.constraints.slot_length_minutes

        for i, day in enumerate(days):
            if not day: continue
            current = datetime.combine(day, start)
            day_end = datetime.combine(day, end)
            day_break_start = datetime.combine(day, break_start)
            day_break_end = datetime.combine(day, break_end)

            while current + timedelta(minutes=slot_len) <= day_end:
                slot_end = current + timedelta(minutes=slot_len)
                if not (current < day_break_end and slot_end > day_break_start):
                    slots.append({'datetime': current, 'day_index': i + 1})
                current += timedelta(minutes=slot_len)
        return slots

    def is_hard_constraint_violated(self, schedule_map, project_id, time_slot, computer_id, ignore_projects=None):
        if ignore_projects is None: ignore_projects = set()
        ignore_projects.add(project_id)

        target_proj = self.projects_map[project_id]
        target_sup = target_proj.supervisor_id
        target_dm = self.demo_markers_map.get(project_id)

        if target_sup in self.availability_constraints:
            if time_slot in self.availability_constraints[target_sup]:
                return True
        
        if target_dm and target_dm in self.availability_constraints:
            if time_slot in self.availability_constraints[target_dm]:
                return True

        for pid, assign in schedule_map.items():
            if pid in ignore_projects: continue
            
            if assign['time'] == time_slot:
                if assign['computer_id'] == computer_id: return True
                
                other_proj = self.projects_map[pid]
                staff_in_slot = {other_proj.supervisor_id, self.demo_markers_map.get(pid)}
                
                if target_sup in staff_in_slot: return True
                if target_dm and target_dm in staff_in_slot: return True
        return False

    def generate_initial_solution(self):
        schedule = {}
        marker_groups = defaultdict(list)
        
        for p in self.projects:
            marker_groups[self.demo_markers_map.get(p.id)].append(p)
            
        for dm_id in marker_groups:
            random.shuffle(marker_groups[dm_id])
        
        sorted_groups = sorted(marker_groups.items(), key=lambda x: len(x[1]), reverse=True)
        
        day1_slots = sorted([s['datetime'] for s in self.valid_slots if s['day_index'] == 1])
        day2_slots = sorted([s['datetime'] for s in self.valid_slots if s['day_index'] == 2])
        all_slots = sorted([s['datetime'] for s in self.valid_slots])

        for dm_id, projects in sorted_groups:
            total = len(projects)
            d1_count = total // 2
            
            self._place_group_consecutively(projects[:d1_count], day1_slots, schedule)
            self._place_group_consecutively(projects[d1_count:], day2_slots, schedule)
        
        unplaced_projects = [p for p in self.projects if p.id not in schedule]
        random.shuffle(unplaced_projects)
        
        for p in unplaced_projects:
            self._place_single(p, all_slots, schedule)
        
        return schedule

    def _place_single(self, project, slots, schedule):
        shuffled_slots = list(slots)
        random.shuffle(shuffled_slots)
        
        for slot in shuffled_slots:
            shuffled_cids = list(self.computer_ids)
            random.shuffle(shuffled_cids)
            
            for cid in shuffled_cids:
                if not self.is_hard_constraint_violated(schedule, project.id, slot, cid):
                    schedule[project.id] = {'time': slot, 'computer_id': cid}
                    return True
        return False

    def _place_group_consecutively(self, projects, available_slots, schedule):
        if not projects: return
        
        for start_idx in range(len(available_slots) - len(projects) + 1):
            temp = {}
            success = True
            
            for i, p in enumerate(projects):
                slot = available_slots[start_idx + i]
                placed = False
                for cid in self.computer_ids:
                    if not self.is_hard_constraint_violated(schedule, p.id, slot, cid):
                        temp[p.id] = {'time': slot, 'computer_id': cid}
                        placed = True
                        break
                if not placed:
                    success = False
                    break
            
            if success:
                schedule.update(temp)
                return True
        
        for p in projects:
            self._place_single(p, available_slots, schedule)
        return False

    def calculate_cost(self, schedule_map, return_details=False):
        staff_schedules = defaultdict(list)
        for pid, assignment in schedule_map.items():
            t = assignment['time']
            staff_schedules[self.projects_map[pid].supervisor_id].append(t)
            if pid in self.demo_markers_map:
                staff_schedules[self.demo_markers_map[pid]].append(t)

        total_penalty = 0
        worst_imbalance_staff = None
        worst_gap_staff = None
        max_imbalance = -1
        max_gap = -1
        
        slot_len = timedelta(minutes=self.constraints.slot_length_minutes)
        day1 = self.constraints.demo_day_1
        day2 = self.constraints.demo_day_2

        threshold = self.constraints.workload_threshold

        for staff_id, times in staff_schedules.items():
            if not times: continue

            d1 = sum(1 for t in times if t.date() == day1)
            d2 = sum(1 for t in times if t.date() == day2)
            total_count = len(times)
            imbalance = abs(d1 - d2)

            if total_count <= threshold:
                # Small load: We WANT imbalance (Consolidate)
                if d1 > 0 and d2 > 0:
                    total_penalty += 2000 
            else:
                # Heavy load: MUST be balanced
                if imbalance > 1:
                    total_penalty += (imbalance ** 3) * 500
            
            if imbalance > max_imbalance:
                max_imbalance = imbalance
                worst_imbalance_staff = staff_id

            # --- GAP PENALTY ---
            if len(times) >= 2:
                times_sorted = sorted(times)
                for day_date in [day1, day2]:
                    day_times = [t for t in times_sorted if t.date() == day_date]
                    if len(day_times) < 2: continue
                        
                    for i in range(len(day_times) - 1):
                        t1, t2 = day_times[i], day_times[i+1]
                        expected_next = t1 + slot_len
                        
                        if t2 > expected_next:
                            gap_minutes = (t2 - expected_next).total_seconds() / 60
                            total_penalty += (gap_minutes ** 2.0) * 20  
                            
                            if gap_minutes > max_gap:
                                max_gap = gap_minutes
                                worst_gap_staff = staff_id

        if return_details:
            return total_penalty, worst_imbalance_staff, worst_gap_staff
        return total_penalty

    def generate_neighbor(self, current_schedule, worst_balance_staff=None, worst_gap_staff=None):
        neighbor = current_schedule.copy()
        if not neighbor: return neighbor, "none"

        weights = [self.op_weights[op] for op in self.operators]
        op_name = random.choices(self.operators, weights=weights, k=1)[0]
        
        project_ids = list(neighbor.keys())
        
        if op_name == 'magnetic_move':
            pid_move = random.choice(project_ids)
            return self._apply_magnetic_move(neighbor, pid_move), op_name

        elif op_name == 'repair_gap':
            candidates = []
            if worst_gap_staff:
                candidates = [pid for pid in project_ids 
                            if self.projects_map[pid].supervisor_id == worst_gap_staff 
                            or self.demo_markers_map.get(pid) == worst_gap_staff]
            
            if candidates:
                return self._apply_magnetic_move(neighbor, random.choice(candidates)), op_name
            else:
                pid_move = random.choice(project_ids)
                return self._apply_magnetic_move(neighbor, pid_move), op_name

        elif op_name == 'consolidate_day':
            threshold = self.constraints.workload_threshold
            all_staff = list(set(p.supervisor_id for p in self.projects) | set(self.demo_markers_map.values()))
            random.shuffle(all_staff)
            
            target_staff = None
            for staff_id in all_staff:
                pids = [pid for pid in project_ids 
                        if self.projects_map[pid].supervisor_id == staff_id 
                        or self.demo_markers_map.get(pid) == staff_id]
                if 0 < len(pids) <= threshold:
                    target_staff = staff_id
                    break
            
            if target_staff:
                staff_projects = [pid for pid in project_ids 
                                if self.projects_map[pid].supervisor_id == target_staff 
                                or self.demo_markers_map.get(pid) == target_staff]
                
                d1_pids = [pid for pid in staff_projects if neighbor[pid]['time'].date() == self.constraints.demo_day_1]
                d2_pids = [pid for pid in staff_projects if neighbor[pid]['time'].date() == self.constraints.demo_day_2]
                
                target_day = self.constraints.demo_day_1 if len(d1_pids) >= len(d2_pids) else self.constraints.demo_day_2
                move_pids = d2_pids if target_day == self.constraints.demo_day_1 else d1_pids
                
                available_slots = [s['datetime'] for s in self.valid_slots if s['datetime'].date() == target_day]
                random.shuffle(available_slots)
                
                for pid in move_pids:
                    placed = False  
                    for slot in available_slots:
                        for cid in self.computer_ids:
                            if not self.is_hard_constraint_violated(neighbor, pid, slot, cid):
                                neighbor[pid] = {'time': slot, 'computer_id': cid}
                                placed = True
                                break  
                        if placed:
                            break  # only break out of the slot loop if we successfully placed it
            
            return neighbor, op_name

        elif op_name == 'repair_heavy_balance':
            threshold = self.constraints.workload_threshold
            target_staff = worst_balance_staff
            
            if not target_staff:
                all_staff = list(set(p.supervisor_id for p in self.projects) | set(self.demo_markers_map.values()))
                random.shuffle(all_staff)
                for staff_id in all_staff:
                    pids = [pid for pid in project_ids if self.projects_map[pid].supervisor_id == staff_id or self.demo_markers_map.get(pid) == staff_id]
                    if len(pids) > threshold:
                        target_staff = staff_id
                        break
            
            if target_staff:
                staff_projects = [pid for pid in project_ids 
                                if self.projects_map[pid].supervisor_id == target_staff 
                                or self.demo_markers_map.get(pid) == target_staff]
                
                if len(staff_projects) > threshold:
                    d1_pids = [pid for pid in staff_projects if neighbor[pid]['time'].date() == self.constraints.demo_day_1]
                    d2_pids = [pid for pid in staff_projects if neighbor[pid]['time'].date() == self.constraints.demo_day_2]
                    
                    if abs(len(d1_pids) - len(d2_pids)) > 1:
                        heavy_pids = d1_pids if len(d1_pids) > len(d2_pids) else d2_pids
                        target_day = self.constraints.demo_day_2 if len(d1_pids) > len(d2_pids) else self.constraints.demo_day_1
                        
                        if heavy_pids:
                            pid_move = random.choice(heavy_pids)
                            available_slots = [s['datetime'] for s in self.valid_slots if s['datetime'].date() == target_day]
                            random.shuffle(available_slots)
                            
                            for slot in available_slots:
                                for cid in self.computer_ids:
                                    if not self.is_hard_constraint_violated(neighbor, pid_move, slot, cid):
                                        neighbor[pid_move] = {'time': slot, 'computer_id': cid}
                                        return neighbor, op_name

            return neighbor, op_name

        return neighbor, op_name

    def _apply_magnetic_move(self, neighbor, pid_move):
        slot_len = timedelta(minutes=self.constraints.slot_length_minutes)
        proj = self.projects_map[pid_move]
        staff_ids = {proj.supervisor_id, self.demo_markers_map.get(pid_move)}
        
        target_slots = []
        for pid_other, assign in neighbor.items():
            if pid_other == pid_move: continue
            other_proj = self.projects_map[pid_other]
            if (other_proj.supervisor_id in staff_ids or self.demo_markers_map.get(pid_other) in staff_ids):
                target_slots.append(assign['time'] - slot_len)
                target_slots.append(assign['time'] + slot_len)
        
        random.shuffle(target_slots)
        for target_time in target_slots:
            if not any(vs['datetime'] == target_time for vs in self.valid_slots): continue
            for cid in self.computer_ids:
                if not self.is_hard_constraint_violated(neighbor, pid_move, target_time, cid):
                    neighbor[pid_move] = {'time': target_time, 'computer_id': cid}
                    return neighbor
        return neighbor

    
    def _calculate_single_staff_cost(self, times):
        if not times:
            return 0
            
        penalty = 0
        day1 = self.constraints.demo_day_1
        day2 = self.constraints.demo_day_2
        slot_len = timedelta(minutes=self.constraints.slot_length_minutes)
        threshold = self.constraints.workload_threshold

        d1 = sum(1 for t in times if t.date() == day1)
        d2 = sum(1 for t in times if t.date() == day2)
        total_count = len(times)
        imbalance = abs(d1 - d2)

        if total_count <= threshold:
            if d1 > 0 and d2 > 0:
                penalty += 2000  # Small load: Consolidate penalty
        else:
            if imbalance > 1:
                penalty += (imbalance ** 3) * 500  # Heavy load: Imbalance penalty

        if len(times) >= 2:
            times_sorted = sorted(times)
            for day_date in [day1, day2]:
                day_times = [t for t in times_sorted if t.date() == day_date]
                if len(day_times) < 2: 
                    continue
                    
                for i in range(len(day_times) - 1):
                    t1, t2 = day_times[i], day_times[i+1]
                    expected_next = t1 + slot_len
                    
                    if t2 > expected_next:
                        gap_minutes = (t2 - expected_next).total_seconds() / 60
                        penalty += (gap_minutes ** 2.0) * 20 

        return penalty

    def calculate_delta(self, current_schedule, neighbor, changed_pids):
        affected_staff = set()
        
        for pid in changed_pids:
            proj = self.projects_map[pid]
            affected_staff.add(proj.supervisor_id)
            dm_id = self.demo_markers_map.get(pid)
            if dm_id:
                affected_staff.add(dm_id)
                
        delta = 0
        
        for staff_id in affected_staff:
            old_times = []
            for pid, assign in current_schedule.items():
                if self.projects_map[pid].supervisor_id == staff_id or self.demo_markers_map.get(pid) == staff_id:
                    old_times.append(assign['time'])
            old_cost = self._calculate_single_staff_cost(old_times)
            
            new_times = []
            for pid, assign in neighbor.items():
                if self.projects_map[pid].supervisor_id == staff_id or self.demo_markers_map.get(pid) == staff_id:
                    new_times.append(assign['time'])
            new_cost = self._calculate_single_staff_cost(new_times)
            
            delta += (new_cost - old_cost)
            
        return delta

    def run_sa(self):
        if not self.projects or not self.computer_ids or not self.valid_slots:
            yield {"status": "error", "message": "Missing Data."}
            return
        
        if len(self.projects) > len(self.demo_markers_map):
            yield {"status": "error", "message": "One or more projects are missing Panel Assignments. Please run the Panel Assignment algorithm first."}
            return

        current_schedule = self.generate_initial_solution()
        if len(current_schedule) < len(self.projects):
            yield {"status": "error", "message": "Capacity Error: need more project slots or fewer projects. (Note: The scheduler may have just hit an unlucky random seed. Try generating again...it might work!)"}
            return

        current_cost, worst_bal, worst_gap = self.calculate_cost(current_schedule, return_details=True)
        
        best_schedule = current_schedule.copy()
        best_cost = current_cost
        
        temperature = float(self.constraints.sa_initial_temperature)
        cooling_rate = float(self.constraints.sa_cooling_rate)
        max_evaluations = int(self.constraints.sa_iterations)
        min_temperature = 1.0

        evaluations = 0
        attempts = 0
        max_attempts = max_evaluations * 10  

        while evaluations < max_evaluations and attempts < max_attempts:
            attempts += 1
            
            neighbor, op_name = self.generate_neighbor(current_schedule, worst_bal, worst_gap)
            
            if op_name == "none":
                continue

            changed_pids = [pid for pid in current_schedule.keys() if current_schedule[pid] != neighbor.get(pid)]
            if not changed_pids:
                continue

            evaluations += 1

            delta = self.calculate_delta(current_schedule, neighbor, changed_pids)
            new_cost = current_cost + delta

            reward = 0
            accepted = False
            
            if new_cost < best_cost:
                reward = 10
                best_cost = new_cost
                best_schedule = neighbor.copy()
                accepted = True
            elif new_cost < current_cost:
                reward = 5
                accepted = True
            else:
                try:
                    acceptance_probability = math.exp(-delta / temperature)
                except OverflowError:
                    acceptance_probability = 0.0
                    
                if random.random() < acceptance_probability:
                    reward = 2
                    accepted = True

            self.op_scores[op_name] += reward
            self.op_counts[op_name] += 1

            if accepted:
                current_schedule = neighbor
                current_cost = new_cost
                _, worst_bal, worst_gap = self.calculate_cost(current_schedule, return_details=True)

            if evaluations > 0 and evaluations % self.segment_length == 0:
                # We are sending 'evaluations' as the iteration count to the frontend progress bar
                yield {"status": "progress", "iteration": evaluations, "total": max_evaluations, "cost": best_cost}
                
                for op in self.operators:
                    if self.op_counts[op] > 0:
                        performance = self.op_scores[op] / self.op_counts[op]
                        old_weight = self.op_weights[op]
                        new_weight = (old_weight * (1 - self.reaction_factor)) + (performance * self.reaction_factor)
                        self.op_weights[op] = max(new_weight, 0.05)
                
                self.op_scores = {op: 0 for op in self.operators}
                self.op_counts = {op: 0 for op in self.operators}

            temperature *= cooling_rate
            if temperature < min_temperature:
                temperature = min_temperature

        yield {"status": "complete", "final_cost": best_cost, "schedule": best_schedule}

    def run_gd(self):
        if not self.projects or not self.computer_ids or not self.valid_slots:
            yield {"status": "error", "message": "Missing Data."}
            return
        
        if len(self.projects) > len(self.demo_markers_map):
            yield {"status": "error", "message": "One or more projects are missing Panel Assignments. Please run the Panel Assignment algorithm first."}
            return

        current_schedule = self.generate_initial_solution()
        if len(current_schedule) < len(self.projects):
            yield {"status": "error", "message": "Capacity Error: need more project slots or less projetcs"}
            return

        current_cost, worst_bal, worst_gap = self.calculate_cost(current_schedule, return_details=True)
        best_schedule = current_schedule.copy()
        best_cost = current_cost
        
        max_evaluations = int(self.constraints.gd_iterations)
        multiplier = float(self.constraints.gd_water_level_multiplier)
        water_level = current_cost * multiplier
        
        rain_speed = water_level / (max_evaluations * 0.9)

        evaluations = 0
        attempts = 0
        max_attempts = max_evaluations * 10  # Failsafe against infinite loops

        while evaluations < max_evaluations and attempts < max_attempts:
            attempts += 1

            neighbor, op_name = self.generate_neighbor(current_schedule, worst_bal, worst_gap)
            
            if op_name == "none":
                continue
                
            changed_pids = [pid for pid in current_schedule.keys() if current_schedule[pid] != neighbor.get(pid)]
            if not changed_pids:
                continue

            evaluations += 1

            water_level -= rain_speed
            if water_level < 0: 
                water_level = 0

            delta = self.calculate_delta(current_schedule, neighbor, changed_pids)
            new_cost = current_cost + delta
            
            reward = 0
            accepted = False

            if new_cost < current_cost or new_cost <= water_level:
                accepted = True
                current_schedule = neighbor
                
                actual_cost, worst_bal, worst_gap = self.calculate_cost(current_schedule, return_details=True)
                
                if actual_cost < best_cost:
                    reward = 10 
                    best_cost = actual_cost
                    best_schedule = current_schedule.copy()
                elif actual_cost < current_cost:
                    reward = 5   
                else:
                    reward = 2   
                
                current_cost = actual_cost

            if accepted: 
                self.op_scores[op_name] += reward
                self.op_counts[op_name] += 1
            
            if evaluations > 0 and evaluations % self.segment_length == 0:
                # We are sending 'evaluations' as the iteration count to the frontend progress bar
                yield {"status": "progress", "iteration": evaluations, "total": max_evaluations, "cost": best_cost}
                
                for op in self.operators:
                    if self.op_counts[op] > 0:
                        performance = self.op_scores[op] / self.op_counts[op]
                        old_weight = self.op_weights[op]
                        new_weight = (old_weight * (1 - self.reaction_factor)) + (performance * self.reaction_factor)
                        self.op_weights[op] = max(new_weight, 0.05)
                
                self.op_scores = {op: 0 for op in self.operators}
                self.op_counts = {op: 0 for op in self.operators}

        yield {"status": "complete", "final_cost": best_cost, "schedule": best_schedule}

    def run(self, algo_type="SA"):
        if algo_type == "GD":
            return self.run_gd()
        return self.run_sa()
    

    def save_to_db(self, schedule_map):
        projects_in_year = db.select(Project.id).where(Project.academic_year == self.target_year)
        self.session.execute(db.delete(DemoSchedule).where(DemoSchedule.project_id.in_(projects_in_year)))
        for pid, data in schedule_map.items():
            new_entry = DemoSchedule(
                project_id=pid,
                supervisor_id=self.projects_map[pid].supervisor_id,
                demo_marker_id=self.demo_markers_map[pid],
                computer_id=data['computer_id'],
                time_slot=data['time']
            )
            self.session.add(new_entry)
        self.session.commit()