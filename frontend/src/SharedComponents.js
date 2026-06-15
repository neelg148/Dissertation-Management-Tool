import { useState, useEffect } from 'react';
import axios from 'axios';
import { Users } from 'lucide-react';
import { useToast } from './ToastContext';

const API_BASE_URL = 'http://127.0.0.1:5000/api';

const EditModal = ({ title, fields, currentData, onSave, onClose, supervisors }) => {
    const [formData, setFormData] = useState(currentData);
    const [isSaving, setIsSaving] = useState(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        await onSave(formData);
        setIsSaving(false);
    };

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 transition-opacity duration-300">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 transform scale-100 transition-transform duration-300">
                <h3 className="text-2xl font-bold text-gray-800 border-b pb-2 mb-4">Edit {title} Record</h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    {fields.map(field => (
                        <div key={field.name}>
                            <label className="block text-sm font-medium text-gray-700">{field.label}</label>
                            {field.type === 'checkbox' ? (
                                <input
                                    type="checkbox"
                                    name={field.name}
                                    checked={formData[field.name] || false}
                                    onChange={handleChange}
                                    className="h-5 w-5 text-indigo-600 rounded mt-1"
                                />
                            ) : field.type === 'select' ? (
                                <select
                                    name={field.name}
                                    value={formData[field.name] || ''}
                                    onChange={handleChange}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 mt-1 bg-white"
                                    required={field.required}
                                >
                                    <option value="" disabled>Select {field.label}</option>
                                    {field.options.map(opt => (
                                        <option key={opt.id} value={opt.id}>{opt.display}</option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    type={field.type || 'text'}
                                    name={field.name}
                                    value={formData[field.name] || ''}
                                    onChange={handleChange}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 mt-1"
                                    required={field.required}
                                    readOnly={field.readOnly}
                                />
                            )}
                        </div>
                    ))}
                    <div className="flex justify-end space-x-3 pt-4">
                        <button type="button" onClick={onClose} className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition duration-150">
                            Cancel
                        </button>
                        <button type="submit" disabled={isSaving} className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition duration-150">
                            {isSaving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const BulkUploadSection = ({ globalYear, onUploadSuccess }) => {
    const [fileType, setFileType] = useState('supervisor');
    const [isUploading, setIsUploading] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [courseCode, setCourseCode] = useState('COMP4027'); 
    const { showToast } = useToast();

    const fileTypes = [
        { value: 'supervisor', label: 'Supervisors' },
        { value: 'panel_marker', label: 'Panel Markers' },
        { value: 'student', label: 'Students' },
        { value: 'computer', label: 'Computer Names' },
        { value: 'project', label: 'Projects' } 
    ];

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (!file.name.toLowerCase().endsWith('.csv')) {
                showToast('Please select a CSV file', 'error'); 
                return;
            }
            setSelectedFile(file);
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const templates = {
                supervisor: { file: 'supervisor_template.csv', content: 'Name,Surname,Email,Short Name\nEnder,Ozcan,ender.ozcan@nottingham.ac.uk,Ozcan' },
                panel_marker: { file: 'panel_marker_template.csv', content: 'Name,Surname,Email,Short Name\nEnder,Ozcan,ender.ozcan@nottingham.ac.uk,Ozcan' },
                student: { file: 'student_template.csv', content: 'Student ID,Name,Surname,Email\nxxxxxxx,Guangsen,Yan,pxxxxxxx@nottingham.ac.uk' },
                computer: { file: 'computer_names_template.csv', content: 'name\nA32-PC01\nA32-PC02\nA32-PC03\nA32-PC04\nA32-PC05' },
                project: { file: 'project_template.csv', content: "SignupSheet,Session title,Full name,ID number,Email address,Department,Module full name\nOzcan's Availability,PESTO,Neel Gaglani,20528331,psyng3@nottingham.ac.uk,Department,PAS" }
            };

            const selected = templates[fileType];
            if (!selected) return;
            
            const blob = new Blob([selected.content], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            
            a.href = url;
            a.download = selected.file;
            document.body.appendChild(a);
            a.click();
            
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            showToast('Template downloaded!', 'success');
        } catch (error) {
            showToast('Error downloading template', 'error');
            console.error('Template export failed:', error);
        }
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        
        if (!selectedFile) {
            showToast('Please select a file to upload', 'error');
            return;
        }

        if (fileType === 'student' && !courseCode.trim()) {
            showToast('Course code is required for students', 'error');
            return;
        }

        setIsUploading(true);
        showToast(`Uploading data for ${globalYear}...`, 'info');

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('file_type', fileType);
        
        if (fileType === 'student') formData.append('course_code', courseCode);
        if (fileType === 'project' || fileType === 'student') formData.append('academic_year', globalYear);

        try {
            const response = await axios.post(`${API_BASE_URL}/upload/bulk`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const { message, errors, error_count } = response.data;
            
            if (error_count > 0) {
                showToast(`${message}. ${error_count} errors.`, 'warning');
                console.log('Upload errors:', errors);
                if (errors.length > 0) {
                    const errorText = `Issues during upload:\n\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? '\n... and more' : ''}`;
                    showToast(errorText, 'warning', 8000);
                }
            } else {
                showToast(message, 'success');
            }

            // Reset inputs
            setSelectedFile(null);
            document.getElementById('file-upload').value = '';

            if (onUploadSuccess) onUploadSuccess();

        } catch (error) {
            const msg = error.response?.data?.message || 'Upload failed. Check the console.';
            showToast(msg, 'error');
            console.error('Bulk upload error:', error.response?.data || error);
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200">
            <h3 className="text-xl font-semibold text-gray-800 mb-4 border-b pb-2 flex items-center">
                <Users className="w-5 h-5 mr-2 text-uon-blue" />
                Bulk Data Import ({globalYear})
            </h3>
            
            <p className="text-gray-600 mb-6">
                Upload CSV files to import multiple records at once. Student and Project uploads will automatically map to the <strong className="text-uon-blue">{globalYear}</strong> academic year.
            </p>

            <form onSubmit={handleUpload} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Data Type</label>
                        <select 
                            value={fileType} 
                            onChange={(e) => setFileType(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue"
                        >
                            {fileTypes.map(type => (
                                <option key={type.value} value={type.value}>{type.label}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">CSV File</label>
                        <input
                            id="file-upload"
                            type="file"
                            accept=".csv"
                            onChange={handleFileSelect}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-uon-blue file:text-white hover:file:bg-uon-navy"
                        />
                        <p className="mt-1 text-xs text-gray-500">Only CSV files accepted</p>
                    </div>
                </div>

                {fileType === 'student' && (
                    <div className="border-t pt-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Course Code for All Students <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={courseCode}
                            onChange={(e) => setCourseCode(e.target.value)}
                            placeholder="e.g., COMP4027"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue"
                            required
                        />
                    </div>
                )}

                <div className="flex flex-col sm:flex-row justify-between items-center space-y-3 sm:space-y-0 sm:space-x-4 pt-4 border-t border-gray-200">
                    <button
                        type="button"
                        onClick={handleDownloadTemplate}
                        className="px-4 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg shadow-sm hover:bg-gray-300 transition flex items-center"
                    >
                        <Users className="w-4 h-4 mr-2" />
                        Download Template
                    </button>

                    <button
                        type="submit"
                        disabled={isUploading || !selectedFile || (fileType === 'student' && !courseCode.trim())}
                        className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center"
                    >
                        {isUploading ? (
                            <>
                                <Users className="w-4 h-4 mr-2 animate-spin" />
                                Processing...
                            </>
                        ) : (
                            <>
                                <Users className="w-4 h-4 mr-2" />
                                Upload CSV
                            </>
                        )}
                    </button>
                </div>
            </form>

            <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <h4 className="font-semibold text-gray-800 mb-2">Expected Format:</h4>
                <div className="text-sm text-gray-600 space-y-1">
                    {(fileType === 'supervisor' || fileType === 'panel_marker') && (
                        <div>
                            <p><strong>Columns:</strong> Name, Surname, Email, Short Name</p>
                            <p className="text-xs text-gray-500 mt-1">Example: Ender,Ozcan,ender.ozcan@nottingham.ac.uk,Ozcan</p>
                        </div>
                    )}
                    {fileType === 'student' && (
                        <div>
                            <p><strong>Columns:</strong> Student ID, Name, Surname, Email</p>
                            <p className="text-xs text-gray-500 mt-1">Example: xxxxxxx,Guangsen,Yan,pxxxxxxx@nottingham.ac.uk</p>
                        </div>
                    )}
                    {fileType === 'computer' && (
                        <div>
                            <p><strong>Columns:</strong> name</p>
                            <p className="text-xs text-gray-500 mt-1">Example: A32-PC01</p>
                        </div>
                    )}
                    {fileType === 'project' && (
                        <div>
                            <p><strong>Columns:</strong> SignupSheet, Session title, Full name, ID number, Email address, Department, Module full name</p>
                            <p className="text-xs text-gray-500 mt-1">Note: Student and Supervisor must already exist in the system.</p>
                        </div>
                    )}
                    <p className="text-xs text-gray-500 mt-2">⚠️ Header row is required. All fields mandatory.</p>
                </div>
            </div>
        </div>
    );
};

const EditStaffModal = (props) => {
    const fields = [
        { name: 'name', label: 'Name', required: true },
        { name: 'surname', label: 'Surname', required: true },
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'short_name', label: 'Short Name', required: true },
        { name: 'is_supervisor', label: 'Is Supervisor?', type: 'checkbox' },
        { name: 'is_panel_marker', label: 'Is Panel Marker?', type: 'checkbox' },
    ];
    return <EditModal title="Staff" fields={fields} {...props} />;
};

const EditStudentModal = (props) => {
    const fields = [
        { name: 'student_id', label: 'Student ID', required: true, readOnly: false },
        { name: 'name', label: 'Name', required: true },
        { name: 'surname', label: 'Surname', required: true },
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'project_course', label: 'Course', required: true },
        { name: 'project_title', label: 'Assigned Project', readOnly: true },
    ];
    return <EditModal title="Student" fields={fields} {...props} />;
};

const EditProjectModal = (props) => {
    const fields = [
        { name: 'title', label: 'Project Title', required: true },
        { name: 'course', label: 'Course Code', required: true },
        { name: 'academic_year', label: 'Academic Year', required: true },
        {
            name: 'supervisor_id',
            label: 'Supervisor',
            type: 'select',
            required: true,
            options: props.supervisors.map(s => ({ id: s.id, display: `${s.short_name} (${s.full_name})` }))
        },
        { name: 'student_name', label: 'Paired Student', readOnly: true }, 
    ];
    return <EditModal title="Project" fields={fields} {...props} />;
};

const EditComputerModal = (props) => {
    const fields = [{ name: 'name', label: 'Computer Name', required: true }];
    return <EditModal title="Computer" fields={fields} {...props} />;
};

// Placed outside to prevent input focus loss on re-render
const ConstraintInputField = ({ label, name, value, onChange, type = 'text', hint, icon: Icon, required = true, ...rest }) => (
    <div className="md:col-span-1">
        <label htmlFor={name} className="block text-sm font-semibold text-gray-700 flex items-center mb-1">
            {Icon && <Icon className="w-4 h-4 mr-2 text-indigo-500" />}
            {label} {required && <span className="text-red-500">*</span>}
        </label>
        <input
            type={type}
            id={name}
            name={name}
            value={value ?? ''}
            onChange={onChange}
            required={required}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
            {...rest}
        />
        {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
);

const SubstitutionModal = ({ staffList, onClose, onSave, onRevert }) => {
    const [activeTab, setActiveTab] = useState('new'); 
    const [history, setHistory] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);

    const [unavailableId, setUnavailableId] = useState('');
    const [replacementMode, setReplacementMode] = useState('existing');
    const [replacementId, setReplacementId] = useState('');
    const [newPerson, setNewPerson] = useState({ name: '', surname: '', email: '', short_name: '' });
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (activeTab === 'history') fetchHistory();
    }, [activeTab]);

    const fetchHistory = async () => {
        setLoadingHistory(true);
        try {
            const response = await axios.get(`${API_BASE_URL}/staff/substitutions`);
            setHistory(response.data.data);
        } catch (error) {
            console.error("Failed to fetch substitution history:", error);
        } finally {
            setLoadingHistory(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        
        await onSave({
            unavailable_id: unavailableId,
            replacement_mode: replacementMode,
            replacement_id: replacementId,
            new_person_details: newPerson
        });
        
        setIsSaving(false);
    };

    const availableReplacements = staffList.filter(s => String(s.id) !== String(unavailableId));

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 flex flex-col max-h-[90vh]">
                <h3 className="text-xl font-bold text-gray-800 border-b pb-2 mb-4 flex items-center justify-between">
                    <div className="flex items-center">
                        <Users className="w-5 h-5 mr-2 text-uon-blue" />
                        Configure Availability
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
                </h3>

                <div className="flex space-x-2 mb-4 bg-gray-100 p-1 rounded-lg">
                    <button
                        onClick={() => setActiveTab('new')}
                        className={`flex-1 py-2 text-sm font-medium rounded-md transition ${activeTab === 'new' ? 'bg-white shadow text-uon-blue' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Make Substitution
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`flex-1 py-2 text-sm font-medium rounded-md transition ${activeTab === 'history' ? 'bg-white shadow text-uon-blue' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Active Substitutions
                    </button>
                </div>

                {activeTab === 'new' && (
                    <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto">
                        <p className="text-sm text-gray-600 bg-amber-50 p-3 rounded border border-amber-200">
                            Select a staff member who cannot attend. Their duties will be transferred to the replacement.
                        </p>
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Who cannot attend?</label>
                            <select 
                                className="w-full border rounded px-3 py-2"
                                value={unavailableId} 
                                onChange={(e) => setUnavailableId(e.target.value)} 
                                required
                            >
                                <option value="">-- Select Staff --</option>
                                {staffList.map(s => <option key={s.id} value={s.id}>{s.short_name} ({s.name} {s.surname})</option>)}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Who will take their place?</label>
                            <div className="flex space-x-4 mb-2">
                                <label className="inline-flex items-center">
                                    <input type="radio" className="form-radio text-uon-blue" checked={replacementMode === 'existing'} onChange={() => setReplacementMode('existing')} />
                                    <span className="ml-2 text-sm">Existing Staff</span>
                                </label>
                                <label className="inline-flex items-center">
                                    <input type="radio" className="form-radio text-uon-blue" checked={replacementMode === 'new'} onChange={() => setReplacementMode('new')} />
                                    <span className="ml-2 text-sm">New Person (External)</span>
                                </label>
                            </div>

                            {replacementMode === 'existing' ? (
                                <select 
                                    className="w-full border rounded px-3 py-2"
                                    value={replacementId} 
                                    onChange={(e) => setReplacementId(e.target.value)}
                                    required={replacementMode === 'existing'} 
                                    disabled={!unavailableId}
                                >
                                    <option value="">-- Select Replacement --</option>
                                    {availableReplacements.map(s => <option key={s.id} value={s.id}>{s.short_name} ({s.name} {s.surname})</option>)}
                                </select>
                            ) : (
                                <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded border">
                                    <input placeholder="First Name" className="border rounded px-2 py-1 text-sm" value={newPerson.name} onChange={e => setNewPerson({...newPerson, name: e.target.value})} required />
                                    <input placeholder="Surname" className="border rounded px-2 py-1 text-sm" value={newPerson.surname} onChange={e => setNewPerson({...newPerson, surname: e.target.value})} required />
                                    <input placeholder="Email" type="email" className="border rounded px-2 py-1 text-sm" value={newPerson.email} onChange={e => setNewPerson({...newPerson, email: e.target.value})} required />
                                    <input placeholder="Short Name" className="border rounded px-2 py-1 text-sm" value={newPerson.short_name} onChange={e => setNewPerson({...newPerson, short_name: e.target.value})} required />
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end pt-4">
                            <button type="submit" disabled={isSaving} className="w-full px-4 py-2 bg-uon-blue text-white rounded hover:bg-uon-navy disabled:opacity-50">
                                {isSaving ? 'Processing...' : 'Confirm Substitution'}
                            </button>
                        </div>
                    </form>
                )}

                {activeTab === 'history' && (
                    <div className="overflow-y-auto flex-1">
                        {loadingHistory ? (
                            <div className="text-center py-4">Loading...</div>
                        ) : history.length === 0 ? (
                            <div className="text-center py-8 text-gray-500 italic">No active substitutions found.</div>
                        ) : (
                            <div className="space-y-3">
                                {history.map(log => (
                                    <div key={log.id} className="border border-gray-200 rounded-lg p-3 bg-gray-50 flex flex-col">
                                        <div className="flex justify-between items-start mb-2">
                                            <div>
                                                <div className="font-semibold text-gray-800">{log.original_name}</div>
                                                <div className="text-xs text-gray-500">Replaced by</div>
                                                <div className="font-semibold text-uon-blue">{log.replacement_name}</div>
                                            </div>
                                            <button 
                                                onClick={() => onRevert(log.id)}
                                                className="px-3 py-1 bg-white border border-red-200 text-red-600 text-xs font-bold rounded hover:bg-red-50 uppercase shadow-sm"
                                            >
                                                Undo / Revert
                                            </button>
                                        </div>
                                        <div className="text-xs text-gray-500 border-t pt-2 mt-1 flex justify-between">
                                            <span>Projects Moved: <strong>{log.project_count}</strong></span>
                                            <span>Panels Moved: <strong>{log.panel_count}</strong></span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

const AvailabilityManager = ({ staffList, onClose }) => {
    const [selectedStaffId, setSelectedStaffId] = useState('');
    const [unavailableSlots, setUnavailableSlots] = useState(new Set()); 
    const [generatedSlots, setGeneratedSlots] = useState([]);
    const { showToast } = useToast();

    useEffect(() => {
        const fetchConstraints = async () => {
            try {
                const response = await axios.get(`${API_BASE_URL}/constraints`);
                const constraints = response.data;
                
                const generate = (dateStr, startStr, endStr, slotMins, breakStart, breakEnd) => {
                    const slots = [];
                    // Using pure minutes to make the math less annoying
                    const timeToMins = (timeStr) => parseInt(timeStr.split(':')[0]) * 60 + parseInt(timeStr.split(':')[1]);
                    
                    let currentMins = timeToMins(startStr);
                    const endMins = timeToMins(endStr);
                    const bStartMins = timeToMins(breakStart);
                    const bEndMins = timeToMins(breakEnd);

                    while (currentMins < endMins) {
                        const nextMins = currentMins + slotMins;
                        
                        // Only add slot if it doesn't overlap the break period
                        if (!(currentMins < bEndMins && nextMins > bStartMins)) {
                            const hh = String(Math.floor(currentMins / 60)).padStart(2, '0');
                            const mm = String(currentMins % 60).padStart(2, '0');
                            
                            // Exact string match to avoid JS Date timezone shifting bugs
                            const exactIsoString = `${dateStr}T${hh}:${mm}:00`;
                            slots.push({ iso: exactIsoString, display: `${hh}:${mm}` });
                        }
                        currentMins = nextMins;
                    }
                    return slots;
                };

                setGeneratedSlots([
                    { date: constraints.demo_day_1, slots: generate(constraints.demo_day_1, constraints.demo_start_time, constraints.demo_end_time, constraints.slot_length_minutes, constraints.break_start_time, constraints.break_end_time) },
                    { date: constraints.demo_day_2, slots: generate(constraints.demo_day_2, constraints.demo_start_time, constraints.demo_end_time, constraints.slot_length_minutes, constraints.break_start_time, constraints.break_end_time) }
                ]);
            } catch (error) { 
                console.error("Failed to load constraints", error); 
            }
        };
        fetchConstraints();
    }, []);

    // Fetch existing availability when a staff member is selected
    useEffect(() => {
        if (!selectedStaffId) { 
            setUnavailableSlots(new Set()); 
            return; 
        }
        
        axios.get(`${API_BASE_URL}/availability/${selectedStaffId}`)
            .then(res => setUnavailableSlots(new Set(res.data)))
            .catch(() => showToast("Error loading availability data", "error"));
    }, [selectedStaffId, showToast]);

    const toggleSlot = (isoString) => {
        setUnavailableSlots(prev => {
            const newSet = new Set(prev);
            if (newSet.has(isoString)) {
                newSet.delete(isoString);
            } else {
                newSet.add(isoString);
            }
            return newSet;
        });
    };

    const handleSave = async () => {
        if (!selectedStaffId) return;
        try {
            await axios.post(`${API_BASE_URL}/availability/${selectedStaffId}`, { 
                unavailable_slots: Array.from(unavailableSlots) 
            });
            showToast("Availability saved! Run the algorithm again to apply changes.", "success");
        } catch (error) { 
            showToast("Error saving availability", "error"); 
        }
    };

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl p-6 h-[80vh] flex flex-col">
                <div className="flex justify-between items-center border-b pb-4 mb-4">
                    <h3 className="text-xl font-bold text-gray-800">Manage Staff Availability</h3>
                    <button onClick={onClose} className="text-2xl">&times;</button>
                </div>
                
                <div className="mb-4">
                    <select className="w-full border rounded p-2" value={selectedStaffId} onChange={(e) => setSelectedStaffId(e.target.value)}>
                        <option value="">-- Select Staff Member --</option>
                        {staffList.map(s => <option key={s.id} value={s.id}>{s.short_name} ({s.name} {s.surname})</option>)}
                    </select>
                </div>
                
                <div className="flex-1 overflow-y-auto">
                    {selectedStaffId ? generatedSlots.map((day, idx) => (
                        <div key={idx} className="mb-6">
                            <h4 className="font-bold mb-2 border-b">Day {idx + 1} ({day.date})</h4>
                            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                                {day.slots.map(slot => {
                                    const isBusy = unavailableSlots.has(slot.iso);
                                    return (
                                        <button 
                                            key={slot.iso} 
                                            onClick={() => toggleSlot(slot.iso)}
                                            className={`py-2 text-sm font-semibold rounded border ${isBusy ? 'bg-red-500 border-red-600 text-white' : 'bg-green-50 border-green-200 text-green-800 hover:bg-green-100'}`}
                                        >
                                            {slot.display} {isBusy ? '(Busy)' : ''}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )) : <p className="text-center text-gray-500 mt-10">Select a staff member to begin.</p>}
                </div>
                
                <div className="border-t pt-4 flex justify-end">
                    <button onClick={handleSave} disabled={!selectedStaffId} className="px-6 py-2 bg-uon-blue text-white rounded hover:bg-uon-navy transition">
                        Save Availability
                    </button>
                </div>
            </div>
        </div>
    );
};

export {
    EditModal, EditStaffModal, EditStudentModal, EditProjectModal, EditComputerModal,
    BulkUploadSection, ConstraintInputField, SubstitutionModal, AvailabilityManager
};