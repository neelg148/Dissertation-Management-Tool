import { useState, useEffect } from 'react';
import axios from 'axios';
import { Clock, Calendar, Users, Trash2, Edit, Key, FileText, AlertTriangle, Download, Upload, Lock } from 'lucide-react';
import { useToast } from './ToastContext';
import { 
    EditStaffModal, EditStudentModal, EditProjectModal, EditComputerModal, 
    BulkUploadSection, ConstraintInputField, SubstitutionModal, AvailabilityManager 
} from './SharedComponents';

const API_BASE_URL = 'http://127.0.0.1:5000/api';

const HomePage = () => {
    const { showToast } = useToast();
    const [timelineDates, setTimelineDates] = useState({});
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    const defaults = {
        topic_agreement: 'Oct 03',
        draft_proposal: 'Oct 15',
        final_proposal: 'Oct 22',
        ethics_checklist: 'Oct 29',
        interim_report: 'Dec 8',
        dissertation_submission: 'Apr 15',
        marks_submission: 'May 8',
        panel_meeting_1: 'May 11',
        conflict_resolution_1: 'May 12',
        demo_days: 'May 14-15',
        demo_marks_deadline: 'May 22',
        conflict_resolution_2: 'Jun 4',
        panel_meeting_2: 'Jun 11',
        ug_marks_submission: 'Jun 12',
        prizes_panel: 'Jun 15',
        examiners_meetings: 'Jun 19-21'
    };

    const fetchTimeline = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/timeline`);
            setTimelineDates(response.data);
        } catch (error) {
            console.error("Error fetching timeline:", error);
        }
    };

    useEffect(() => {
        fetchTimeline();
    }, []);

    const getDate = (key) => timelineDates[key] || defaults[key];

    const handleDownloadTemplate = () => {
        let csvContent = "Event Key,Date\n";
        Object.keys(defaults).forEach(key => {
            csvContent += `${key},${getDate(key)}\n`;
        });
        
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'timeline_dates_template.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showToast('Timeline template downloaded.', 'success');
    };

    const handleFileSelect = (e) => {
        const file = e.target.files[0];
        if (file && file.name.toLowerCase().endsWith('.csv')) {
            setSelectedFile(file);
        } else if (file) {
            showToast('Please select a valid CSV file', 'error');
        }
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!selectedFile) {
            showToast('Please select a file first.', 'warning');
            return;
        }

        setUploading(true);
        const formData = new FormData();
        formData.append('file', selectedFile);

        try {
            const response = await axios.post(`${API_BASE_URL}/timeline/upload`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            showToast(response.data.message, 'success');
            setSelectedFile(null);
            document.getElementById('timeline-file-upload').value = '';
            fetchTimeline(); 
        } catch (error) {
            showToast(error.response?.data?.message || 'Error uploading timeline CSV.', 'error');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="space-y-6 p-6">
            <h3 className="text-3xl font-extrabold text-uon-blue border-b pb-2">Welcome to the Dissertation Scheduler</h3>
            
            <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
                <p className="text-gray-700 leading-relaxed mb-4">
                    This specialised tool automates two critical tasks for the Computer Science dissertation process: the allocation of <span className="font-semibold text-uon-blue">Panel Markers</span> and the generation of conflict-free <span className="font-semibold text-uon-green">Demo Schedules</span>.
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                    <div className="space-y-4">
                        <h4 className="text-xl font-bold text-uon-blue">System Capabilities</h4>
                        <ul className="space-y-3">
                            <li className="flex items-start">
                                <div className="bg-uon-blue rounded-full p-1 mr-3 mt-1"><Users className="w-3 h-3 text-white" /></div>
                                <span><strong>Data Management:</strong> Upload and manage supervisors, panel markers, students, and projects</span>
                            </li>
                            <li className="flex items-start">
                                <div className="bg-uon-green rounded-full p-1 mr-3 mt-1"><Calendar className="w-3 h-3 text-white" /></div>
                                <span><strong>Panel Assignment:</strong> Automatically assign 3 unique panel markers to each project</span>
                            </li>
                            <li className="flex items-start">
                                <div className="bg-amber-500 rounded-full p-1 mr-3 mt-1"><Clock className="w-3 h-3 text-white" /></div>
                                <span><strong>Demo Scheduling:</strong> Generate conflict-free demonstration timetables</span>
                            </li>
                            <li className="flex items-start">
                                <div className="bg-purple-500 rounded-full p-1 mr-3 mt-1"><Edit className="w-3 h-3 text-white" /></div>
                                <span><strong>Constraint Management:</strong> Configure demo dates, times, and scheduling parameters</span>
                            </li>
                            <li className="flex items-start">
                                <div className="bg-indigo-500 rounded-full p-1 mr-3 mt-1"><Key className="w-3 h-3 text-white" /></div>
                                <span><strong>Hidden ID Assignment:</strong> Assign and view hidden ID mappings for panel markers</span>
                            </li>
                            <li className="flex items-start">
                                <div className="bg-red-500 rounded-full p-1 mr-3 mt-1"><FileText className="w-3 h-3 text-white" /></div>
                                <span><strong>CSV File Processing:</strong> Combine and process multiple CSV files with course code filtering</span>
                            </li>
                            <li className="flex items-start">
                                <div className="bg-orange-500 rounded-full p-1 mr-3 mt-1"><AlertTriangle className="w-3 h-3 text-white" /></div>
                                <span><strong>Marking Conflict Detection:</strong> Review and identify clashes between PM marking bands and supervisor raw marks</span>
                            </li>
                        </ul>
                    </div>

                    <div className="space-y-4">
                        <h4 className="text-xl font-bold text-uon-green">Workflow Process</h4>
                        <div className="space-y-2 text-sm">
                            <div className="flex items-center bg-gray-50 p-3 rounded-lg">
                                <div className="bg-uon-blue text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold mr-3">1</div>
                                <span>Upload master data (Supervisors, Panel Markers, Students, Projects)</span>
                            </div>
                            <div className="flex items-center bg-gray-50 p-3 rounded-lg">
                                <div className="bg-uon-blue text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold mr-3">2</div>
                                <span>Run Panel Assignment Algorithm to assign markers</span>
                            </div>
                            <div className="flex items-center bg-gray-50 p-3 rounded-lg">
                                <div className="bg-uon-blue text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold mr-3">3</div>
                                <span>Configure demo constraints (dates, times, breaks, parallel sessions)</span>
                            </div>
                            <div className="flex items-center bg-gray-50 p-3 rounded-lg">
                                <div className="bg-uon-blue text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold mr-3">4</div>
                                <span>Generate Demo Schedule for demonstration days</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
                <h4 className="text-xl font-bold text-uon-blue mb-4 border-b pb-2">Key Features</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="text-center p-6 bg-uon-light-blue bg-opacity-10 rounded-lg border border-uon-light-blue">
                        <Users className="w-10 h-10 text-uon-blue mx-auto mb-3" />
                        <h5 className="font-semibold text-uon-blue text-lg mb-2">Bulk Data Import</h5>
                        <p className="text-sm text-gray-600">Upload CSV files for supervisors, panel markers, and students with template support</p>
                    </div>
                    <div className="text-center p-6 bg-uon-light-green bg-opacity-10 rounded-lg border border-uon-light-green">
                        <Calendar className="w-10 h-10 text-uon-green mx-auto mb-3" />
                        <h5 className="font-semibold text-uon-green text-lg mb-2">Smart Scheduling</h5>
                        <p className="text-sm text-gray-600">Automated algorithms ensure fair workload distribution and conflict-free schedules</p>
                    </div>
                    <div className="text-center p-6 bg-amber-50 rounded-lg border border-amber-200">
                        <Edit className="w-10 h-10 text-amber-500 mx-auto mb-3" />
                        <h5 className="font-semibold text-amber-600 text-lg mb-2">Real-time Editing</h5>
                        <p className="text-sm text-gray-600">Edit individual records and manage student-project pairings with ease</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200 lg:col-span-2">
                    <h4 className="text-xl font-bold text-uon-blue mb-4 border-b pb-2">Dissertation Timeline</h4>
                    <div className="space-y-4">
                        <div className="flex items-start border-l-4 border-uon-blue pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-blue">{getDate('topic_agreement')}</span></div>
                            <div>
                                <p className="font-medium">Project Topic Agreement</p>
                                <p className="text-sm text-gray-600">Deadline for students to finalise project topics with supervisors</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-uon-green pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-green">{getDate('draft_proposal')}</span></div>
                            <div>
                                <p className="font-medium">Draft Proposal Submission</p>
                                <p className="text-sm text-gray-600">Submit draft project proposals to supervisors for feedback</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-uon-green pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-green">{getDate('final_proposal')}</span></div>
                            <div>
                                <p className="font-medium">Final Proposal Submission</p>
                                <p className="text-sm text-gray-600">Submit final project proposals to supervisors for feedback</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-uon-blue pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-blue">{getDate('ethics_checklist')}</span></div>
                            <div>
                                <p className="font-medium">Data Management & Ethics Checklist</p>
                                <p className="text-sm text-gray-600">Deadline for Research Ethics Clearance and submission of Data Management Plan</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-amber-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-amber-600">{getDate('interim_report')}</span></div>
                            <div>
                                <p className="font-medium">Interim Report Submission</p>
                                <p className="text-sm text-gray-600">Submit interim report in PDF format</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-red-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-red-600">{getDate('dissertation_submission')}</span></div>
                            <div>
                                <p className="font-medium">Dissertation Submission</p>
                                <p className="text-sm text-gray-600">Final dissertation submission deadline</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-purple-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-purple-600">{getDate('marks_submission')}</span></div>
                            <div>
                                <p className="font-medium">Marks Submission</p>
                                <p className="text-sm text-gray-600">Deadline for supervisors and panel members to submit marks</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-indigo-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-indigo-600">{getDate('panel_meeting_1')}</span></div>
                            <div>
                                <p className="font-medium">Panel Meeting #1</p>
                                <p className="text-sm text-gray-600">Panel meeting #1 to review buckets and marks</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-uon-blue pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-blue">{getDate('conflict_resolution_1')}</span></div>
                            <div>
                                <p className="font-medium">Conflict Resolution</p>
                                <p className="text-sm text-gray-600">Conflict resolution begins the following day</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-uon-green pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-green">{getDate('demo_days')}</span></div>
                            <div>
                                <p className="font-medium">Demo Days</p>
                                <p className="text-sm text-gray-600">Project demonstrations and SET/SEM questionnaires</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-amber-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-amber-600">{getDate('demo_marks_deadline')}</span></div>
                            <div>
                                <p className="font-medium">Demo Marks Deadline</p>
                                <p className="text-sm text-gray-600">Deadline for submission of demo marks</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-uon-blue pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-blue">{getDate('conflict_resolution_2')}</span></div>
                            <div>
                                <p className="font-medium">Conflict Resolution</p>
                                <p className="text-sm text-gray-600">Deadline for resolving marking conflicts</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-indigo-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-indigo-600">{getDate('panel_meeting_2')}</span></div>
                            <div>
                                <p className="font-medium">Panel Meeting #2</p>
                                <p className="text-sm text-gray-600">Panel meeting #2 to examine borderline cases, nominate project prizes and double-check fails</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-uon-blue pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-uon-blue">{getDate('ug_marks_submission')}</span></div>
                            <div>
                                <p className="font-medium">UG Marks Submission</p>
                                <p className="text-sm text-gray-600">Deadline to submit Undergraduate marks</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-purple-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-purple-600">{getDate('prizes_panel')}</span></div>
                            <div>
                                <p className="font-medium">Prizes Panel Meeting</p>
                                <p className="text-sm text-gray-600">Prizes panel meeting to determine project prizes</p>
                            </div>
                        </div>
                        <div className="flex items-start border-l-4 border-gray-500 pl-4 py-2">
                            <div className="w-32 flex-shrink-0"><span className="font-semibold text-gray-600">{getDate('examiners_meetings')}</span></div>
                            <div>
                                <p className="font-medium">Examiners' Meetings</p>
                                <p className="text-sm text-gray-600">Internal and external examiners' review meetings</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200 lg:col-span-1 flex flex-col">
                    <h4 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center">
                        <Upload className="w-5 h-5 mr-2 text-uon-blue" /> Update Dates
                    </h4>
                    <p className="text-sm text-gray-600 mb-6">
                        Need to update the timeline for a new academic year? Download the template, change the dates, and upload it here. Only the dates will change.
                    </p>
                    
                    <button
                        type="button"
                        onClick={handleDownloadTemplate}
                        className="w-full mb-6 px-4 py-2 bg-gray-100 text-gray-700 font-semibold rounded-lg shadow-sm border border-gray-300 hover:bg-gray-200 transition flex items-center justify-center"
                    >
                        <Download className="w-4 h-4 mr-2" /> Download Template
                    </button>

                    <form onSubmit={handleUpload} className="flex flex-col space-y-4 flex-grow">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Upload CSV File
                            </label>
                            <input
                                id="timeline-file-upload"
                                type="file"
                                accept=".csv"
                                onChange={handleFileSelect}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-uon-blue file:text-white hover:file:bg-uon-navy text-sm"
                            />
                            <p className="mt-2 text-xs text-gray-500">
                                ⚠️ Do not change the "Event Key" column in the template.
                            </p>
                        </div>
                        
                        <div className="mt-auto pt-4">
                            <button
                                type="submit"
                                disabled={uploading || !selectedFile}
                                className="w-full px-6 py-2 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
                            >
                                {uploading ? (
                                    <>
                                        <Upload className="w-4 h-4 mr-2 animate-spin" /> Processing...
                                    </>
                                ) : (
                                    <>
                                        <Upload className="w-4 h-4 mr-2" /> Update Timeline
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>

            </div>

            <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200 mt-6">
                <h5 className="font-bold text-uon-blue mb-4 text-lg border-b pb-2">Getting Started Guide</h5>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="text-center p-4 bg-uon-light-blue bg-opacity-10 rounded-lg border border-uon-light-blue">
                        <div className="bg-uon-blue text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold mx-auto mb-2">1</div>
                        <strong className="text-uon-blue">Data Management</strong>
                        <p className="text-gray-600 text-sm mt-2">Upload supervisor, student, and panel marker data</p>
                    </div>
                    <div className="text-center p-4 bg-uon-light-green bg-opacity-10 rounded-lg border border-uon-light-green">
                        <div className="bg-uon-green text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold mx-auto mb-2">2</div>
                        <strong className="text-uon-green">Set Constraints</strong>
                        <p className="text-gray-600 text-sm mt-2">Configure demo dates, times, and scheduling parameters</p>
                    </div>
                    <div className="text-center p-4 bg-amber-50 rounded-lg border border-amber-200">
                        <div className="bg-amber-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold mx-auto mb-2">3</div>
                        <strong className="text-amber-600">Run Algorithms</strong>
                        <p className="text-gray-600 text-sm mt-2">Generate panel assignments and demo schedules</p>
                    </div>
                    <div className="text-center p-4 bg-purple-50 rounded-lg border border-purple-200">
                        <div className="bg-purple-500 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold mx-auto mb-2">4</div>
                        <strong className="text-purple-600">Export Results</strong>
                        <p className="text-gray-600 text-sm mt-2">Download final schedules and assignment sheets</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

const MappingViewer = ({ globalYear }) => {
    const [hiddenIdMappings, setHiddenIdMappings] = useState([]);
    const [panelAssignments, setPanelAssignments] = useState([]);
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('hidden_ids');

    useEffect(() => {
        const fetchHiddenIdMappings = async () => {
            setLoading(true);
            try {
                const response = await axios.get(`${API_BASE_URL}/mappings/hidden_ids`);
                setHiddenIdMappings(response.data.data);
            } catch (error) {
                console.error("Error fetching hidden ID mappings:", error);
            } finally {
                setLoading(false);
            }
        };

        const fetchPanelAssignments = async () => {
            setLoading(true);
            try {
                const response = await axios.get(`${API_BASE_URL}/mappings/panel_assignments?year=${globalYear}`);
                setPanelAssignments(response.data.data);
            } catch (error) {
                console.error("Error fetching panel assignments:", error);
            } finally {
                setLoading(false);
            }
        };

        if (activeTab === 'hidden_ids') {
            fetchHiddenIdMappings();
        } else {
            fetchPanelAssignments();
        }
    }, [activeTab, globalYear]);

    return (
        <div className="space-y-6 p-6">
            <h3 className="text-3xl font-extrabold text-gray-900 border-b pb-2">
                Mapping Viewer
            </h3>

            <div className="flex space-x-4 border-b">
                <button
                    onClick={() => setActiveTab('hidden_ids')}
                    className={`px-4 py-2 font-medium ${
                        activeTab === 'hidden_ids'
                            ? 'border-b-2 border-uon-blue text-uon-blue'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                    Hidden ID Mappings
                </button>
                <button
                    onClick={() => setActiveTab('assignments')}
                    className={`px-4 py-2 font-medium ${
                        activeTab === 'assignments'
                            ? 'border-b-2 border-uon-blue text-uon-blue'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                    Panel Assignments
                </button>
            </div>

            {loading ? (
                <div className="text-center py-8">Loading mappings...</div>
            ) : activeTab === 'hidden_ids' ? (
                <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hidden ID</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Staff Member</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Short Name</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {hiddenIdMappings.map((mapping) => (
                                <tr key={mapping.hidden_id}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-uon-blue">{mapping.hidden_id}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{mapping.staff_name}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{mapping.staff_email}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{mapping.staff_short_name}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Project</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Supervisor</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Panel Member</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hidden ID</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rank</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Demo Marker</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {panelAssignments.map((assignment, index) => (
                                <tr key={index}>
                                    <td className="px-6 py-4 text-sm text-gray-900">{assignment.project_title}</td>
                                    <td className="px-6 py-4 text-sm text-gray-700 font-medium">{assignment.supervisor_info}</td>
                                    <td className="px-6 py-4 text-sm text-gray-500">{assignment.panel_member_name}</td>
                                    <td className="px-6 py-4 text-sm font-mono text-uon-blue">{assignment.hidden_id}</td>
                                    <td className="px-6 py-4 text-sm text-gray-500">{assignment.assignment_rank}</td>
                                    <td className="px-6 py-4 text-sm">
                                        {assignment.is_demo_marker ? (
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Yes</span>
                                        ) : (
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">No</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

const PanelAssignmentPage = ({ globalYear, isYearEditable }) => {
    const [loading, setLoading] = useState(false);
    const { showToast } = useToast();
    const [assignmentResults, setAssignmentResults] = useState([]);
    const [summaryStats, setSummaryStats] = useState({
        panelStats: [],
        averages: { assignments: 0, demoMarker: 0 }
    });

    const [conflictStats, setConflictStats] = useState(null);
    const [activeTab, setActiveTab] = useState('summary'); 
    
    const [editingId, setEditingId] = useState(null);
    const [editData, setEditData] = useState({});
    const [availableShortNames, setAvailableShortNames] = useState([]);

    const fetchConflictMatrix = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/projects/conflict-matrix`);
            setConflictStats(response.data);
        } catch (error) {
            console.error("Error fetching conflict matrix:", error);
        }
    };
    
    const fetchStaffShortNameMap = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/data/staff`);
            const staffData = response.data.data || [];
            
            const nameToShortNameMap = {};
            const emailToShortNameMap = {};
            const shortNameToFullNameMap = {};
            const shortNameToIdMap = {};
            const shortNameToEmailMap = {};
            const shortNameToIsPanelMarkerMap = {};
            const panelMarkerShortNames = [];
            const allShortNames = [];
            
            staffData.forEach(staff => {
                const fullName = `${staff.name} ${staff.surname}`.trim();
                nameToShortNameMap[fullName] = staff.short_name;
                emailToShortNameMap[staff.email] = staff.short_name;
                shortNameToFullNameMap[staff.short_name] = fullName;
                shortNameToIdMap[staff.short_name] = staff.id;
                shortNameToEmailMap[staff.short_name] = staff.email;
                shortNameToIsPanelMarkerMap[staff.short_name] = staff.is_panel_marker;
                
                if (staff.short_name && !allShortNames.includes(staff.short_name)) {
                    allShortNames.push(staff.short_name);
                }
                
                if (staff.short_name && staff.is_panel_marker && !panelMarkerShortNames.includes(staff.short_name)) {
                    panelMarkerShortNames.push(staff.short_name);
                }
                
                nameToShortNameMap[staff.surname] = staff.short_name;
            });
            
            return { 
                nameToShortNameMap, 
                emailToShortNameMap, 
                shortNameToFullNameMap,
                shortNameToIdMap,
                shortNameToEmailMap,
                shortNameToIsPanelMarkerMap,
                allShortNames: allShortNames.sort(),
                panelMarkerShortNames: panelMarkerShortNames.sort()
            };
        } catch (error) {
            console.error("Error fetching staff data:", error);
            return { 
                nameToShortNameMap: {}, 
                emailToShortNameMap: {}, 
                shortNameToFullNameMap: {},
                shortNameToIdMap: {},
                shortNameToEmailMap: {},
                shortNameToIsPanelMarkerMap: {},
                allShortNames: [],
                panelMarkerShortNames: []
            };
        }
    };

    const calculateSummaryStats = (assignments, staffMaps) => {
        if (!assignments || assignments.length === 0) {
            return { panelStats: [], averages: { assignments: 0, demoMarker: 0 } };
        }

        const { shortNameToFullNameMap, shortNameToEmailMap } = staffMaps;

        const supervisorProjectCounts = {};
        assignments.forEach(project => {
            if (project.supervisor_short_name && project.supervisor_short_name !== 'N/A') {
                if (!supervisorProjectCounts[project.supervisor_short_name]) {
                    supervisorProjectCounts[project.supervisor_short_name] = 0;
                }
                supervisorProjectCounts[project.supervisor_short_name]++;
            }
        });

        const panelMap = new Map();
        
        assignments.forEach(project => {
            const processPanelMember = (panelShortName, isDemoMarker = false) => {
                if (!panelShortName || panelShortName === 'N/A') return;
                
                if (!panelMap.has(panelShortName)) {
                    let supervisorProjects = 0;
                    Object.keys(supervisorProjectCounts).forEach(supervisorShortName => {
                        if (supervisorShortName.toLowerCase() === panelShortName.toLowerCase()) {
                            supervisorProjects = supervisorProjectCounts[supervisorShortName];
                        }
                    });
                    
                    const email = shortNameToEmailMap[panelShortName] || '';
                    
                    panelMap.set(panelShortName, {
                        name: shortNameToFullNameMap[panelShortName] || panelShortName,
                        shortName: panelShortName,
                        email: email,
                        totalAssignments: 0,
                        supervisorProjects: supervisorProjects,
                        demoMarkerProjects: 0
                    });
                }
                
                const stats = panelMap.get(panelShortName);
                stats.totalAssignments++;
                if (isDemoMarker) {
                    stats.demoMarkerProjects++;
                }
            };

            processPanelMember(project.panel_member_1_short, true);
            processPanelMember(project.panel_member_2_short, false);
            processPanelMember(project.panel_member_3_short, false);
        });

        const panelStats = Array.from(panelMap.values()).sort((a, b) => 
            b.totalAssignments - a.totalAssignments
        );

        const totalAssignments = panelStats.reduce((sum, panel) => sum + panel.totalAssignments, 0);
        const totalDemoMarkerProjects = panelStats.reduce((sum, panel) => sum + panel.demoMarkerProjects, 0);
        
        const averages = {
            assignments: panelStats.length > 0 ? (totalAssignments / panelStats.length) : 0,
            demoMarker: panelStats.length > 0 ? (totalDemoMarkerProjects / panelStats.length) : 0
        };

        return { panelStats, averages };
    };

    const transformPanelData = (rawData, staffMaps) => {
        const { nameToShortNameMap, emailToShortNameMap, shortNameToEmailMap } = staffMaps;
        
        return rawData.map(item => {
            const getShortName = (fullName, email) => {
                if (fullName && fullName !== 'N/A' && nameToShortNameMap[fullName]) return nameToShortNameMap[fullName];
                if (email && email !== 'N/A' && emailToShortNameMap[email]) return emailToShortNameMap[email];
                if (fullName && fullName !== 'N/A') {
                    const parts = fullName.trim().split(' ');
                    return parts[parts.length - 1];
                }
                return 'N/A';
            };
            
            const getEmailFromShortName = (shortName) => {
                if (shortName && shortName !== 'N/A' && shortNameToEmailMap[shortName]) return shortNameToEmailMap[shortName];
                return 'N/A';
            };
            
            const pm1Short = getShortName(item.panel_member_1_name, item.pm1_email);
            const pm2Short = getShortName(item.panel_member_2_name, item.pm2_email);
            const pm3Short = getShortName(item.panel_member_3_name, item.pm3_email);
            
            const pm1Email = getEmailFromShortName(pm1Short);
            const pm2Email = getEmailFromShortName(pm2Short);
            const pm3Email = getEmailFromShortName(pm3Short);
            
            const demoMarkerShort = pm1Short !== 'N/A' ? pm1Short : 'N/A';
            
            return {
                project_id: item.project_id || 'N/A',
                project_title: item.project_title || 'N/A',
                supervisor_short_name: item.supervisor_short_name || 'N/A',
                course: item.course || 'N/A',
                student_id: item.student_id || 'N/A',
                student_name: item.student_name || 'Unassigned',
                
                panel_member_1_short: pm1Short,
                panel_member_2_short: pm2Short,
                panel_member_3_short: pm3Short,
                demo_marker_short: demoMarkerShort,
                
                pm1_email: pm1Email,
                pm2_email: pm2Email,
                pm3_email: pm3Email,
                
                panel_member_1_name: item.panel_member_1_name || 'N/A',
                panel_member_2_name: item.panel_member_2_name || 'N/A',
                panel_member_3_name: item.panel_member_3_name || 'N/A',
                demo_marker_name: item.demo_marker_name || item.panel_member_1_name || 'N/A',
                
                hidden_id_1: item.hidden_id_1 || 'N/A',
                hidden_id_2: item.hidden_id_2 || 'N/A',
                hidden_id_3: item.hidden_id_3 || 'N/A'
            };
        });
    };

    const convertToCSV = (data) => {
        if (!data || data.length === 0) return '';
        
        const headers = [
            'ID', 'Student Name', 'Project Title', 'Supervisor', 'Course',
            'Panel Member 1 (Short)', 'Panel Member 2 (Short)', 'Panel Member 3 (Short)', 'DEMO Marker (Short)',
            'Hidden ID PM 1', 'Hidden ID PM 2', 'Hidden ID PM 3',
            'PM1 Email', 'PM2 Email', 'PM3 Email'
        ];
        
        const csvRows = data.map(project => [
            project.student_id || 'N/A',
            project.student_name || 'Unassigned',
            `"${(project.project_title || 'N/A').replace(/"/g, '""')}"`,
            project.supervisor_short_name || 'N/A',
            project.course || 'N/A',
            project.panel_member_1_short || 'N/A',
            project.panel_member_2_short || 'N/A',
            project.panel_member_3_short || 'N/A',
            project.demo_marker_short || 'N/A',
            project.hidden_id_1 || 'N/A',
            project.hidden_id_2 || 'N/A',
            project.hidden_id_3 || 'N/A',
            project.pm1_email || 'N/A',
            project.pm2_email || 'N/A',
            project.pm3_email || 'N/A'
        ]);
        
        return [headers, ...csvRows].map(row => row.join(',')).join('\n');
    };

    const handleDownloadCSV = () => {
        if (assignmentResults.length === 0) {
            showToast('No data available to download', 'error');
            return;
        }
        
        try {
            const csvContent = convertToCSV(assignmentResults);
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const timestamp = new Date().toISOString().split('T')[0];
            link.setAttribute('href', url);
            link.setAttribute('download', `panel_assignments_${timestamp}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            showToast('CSV file downloaded successfully!', 'success');
        } catch (error) {
            console.error('Error downloading CSV:', error);
            showToast('Error downloading CSV file', 'error');
        }
    };

    const fetchAssignmentResults = async () => {
        setLoading(true);
        try {
            const staffMaps = await fetchStaffShortNameMap();
            setAvailableShortNames(staffMaps.panelMarkerShortNames); 
            
            const response = await axios.get(`${API_BASE_URL}/panel_assignments/results?year=${globalYear}`);
            const rawData = response.data.data || [];
            
            if (rawData.length === 0) {
                setAssignmentResults([]);
                setSummaryStats({ panelStats: [], averages: { assignments: 0, demoMarker: 0 } });
                return;
            }
            
            const transformedData = transformPanelData(rawData, staffMaps);
            setAssignmentResults(transformedData);
            
            const summary = calculateSummaryStats(transformedData, staffMaps);
            setSummaryStats(summary);
            await fetchConflictMatrix();
            
        } catch (error) {
            console.error("Error fetching assignment results:", error);
            setAssignmentResults([]);
            setSummaryStats({ panelStats: [], averages: { assignments: 0, demoMarker: 0 } });
        } finally {
            setLoading(false);
        }
    };

    const handleRunAssignment = async () => {
        if (!window.confirm("Are you sure you want to run the Panel Assignment algorithm? This will overwrite all existing assignments!")) {
            return;
        }

        setLoading(true);
        showToast('Running Hyperheuristic 1... Please wait.', 'info');

        try {
            const response = await axios.post(`${API_BASE_URL}/algorithm/run_hh1`, { year: globalYear });
            showToast(response.data.message, 'success');
            await fetchAssignmentResults();
        } catch (error) {
            const msg = error.response?.data?.message || 'Error executing HH1. Check backend console for details.';
            showToast(msg, 'error'); 
            console.error("HH1 Execution Error:", error.response?.data || error);
        } finally {
            setLoading(false);
        }
    };

    const handleEditStart = (project) => {
        setEditingId(project.project_id);
        setEditData({
            panel_member_1_short: project.panel_member_1_short || '',
            panel_member_2_short: project.panel_member_2_short || '',
            panel_member_3_short: project.panel_member_3_short || '',
            demo_marker_short: project.demo_marker_short || ''
        });
    };

    const handleEditCancel = () => {
        setEditingId(null);
        setEditData({});
    };

    const handleEditSave = async (project) => {
        const errors = [];
        
        const panelMembers = [
            editData.panel_member_1_short,
            editData.panel_member_2_short,
            editData.panel_member_3_short
        ];
        
        let staffMaps;
        try {
            staffMaps = await fetchStaffShortNameMap();
        } catch (error) {
            showToast(`Error fetching staff data for validation.`, 'error');
            return;
        }
        
        panelMembers.forEach((shortName, index) => {
            if (shortName && shortName !== 'N/A') {
                if (!staffMaps.allShortNames.includes(shortName)) {
                    errors.push(`Panel Member ${index + 1} "${shortName}" does not exist. Please use a valid staff short name.`);
                } 
                else if (!staffMaps.shortNameToIsPanelMarkerMap[shortName]) {
                    errors.push(`Panel Member ${index + 1} "${shortName}" is not a panel marker. Only panel markers can be assigned.`);
                }
            }
        });
        
        if (editData.demo_marker_short && editData.demo_marker_short !== 'N/A') {
            if (!panelMembers.includes(editData.demo_marker_short)) {
                errors.push(`Demo Marker "${editData.demo_marker_short}" must be one of the panel members (Panel Member 1, 2, or 3).`);
            }
            
            if (staffMaps.allShortNames.includes(editData.demo_marker_short)) {
                if (!staffMaps.shortNameToIsPanelMarkerMap[editData.demo_marker_short]) {
                    errors.push(`Demo Marker "${editData.demo_marker_short}" is not a panel marker. Only panel markers can be demo markers.`);
                }
            } else {
                errors.push(`Demo Marker "${editData.demo_marker_short}" does not exist. Please use a valid staff short name.`);
            }
        }
        
        const uniquePanelMembers = new Set(panelMembers.filter(name => name && name !== 'N/A'));
        if (uniquePanelMembers.size < panelMembers.filter(name => name && name !== 'N/A').length) {
            errors.push("Panel members must be unique. Duplicate short names found.");
        }
        
        const supervisorShortName = project.supervisor_short_name;
        panelMembers.forEach((shortName, index) => {
            if (shortName && shortName !== 'N/A' && shortName === supervisorShortName) {
                errors.push(`Panel Member ${index + 1} "${shortName}" is the supervisor of this project. A supervisor cannot mark their own project.`);
            }
        });
        
        if (errors.length > 0) {
            showToast(`Validation errors:\n${errors.join('\n')}`, 'error'); 
            return;
        }
        
        try {
            showToast(`Updating panel assignments...`, 'info');

            const getHiddenIdForStaff = async (staffId) => {
                try {
                    const response = await axios.get(`${API_BASE_URL}/mappings/hidden_ids`);
                    const hiddenIdData = response.data.data || [];
                    const mapping = hiddenIdData.find(item => item.staff_id === staffId);
                    return mapping ? mapping.hidden_id : 'N/A';
                } catch (error) {
                    console.error("Error fetching hidden ID:", error);
                    return 'N/A';
                }
            };
            
            const pm1Id = editData.panel_member_1_short ? staffMaps.shortNameToIdMap[editData.panel_member_1_short] : null;
            const pm2Id = editData.panel_member_2_short ? staffMaps.shortNameToIdMap[editData.panel_member_2_short] : null;
            const pm3Id = editData.panel_member_3_short ? staffMaps.shortNameToIdMap[editData.panel_member_3_short] : null;
            
            const hiddenId1 = pm1Id ? await getHiddenIdForStaff(pm1Id) : 'N/A';
            const hiddenId2 = pm2Id ? await getHiddenIdForStaff(pm2Id) : 'N/A';
            const hiddenId3 = pm3Id ? await getHiddenIdForStaff(pm3Id) : 'N/A';
            
            try {
                await axios.put(`${API_BASE_URL}/panel_assignments/update`, {
                    project_id: project.project_id,
                    panel_member_short_names: [
                        editData.panel_member_1_short || 'N/A',
                        editData.panel_member_2_short || 'N/A',
                        editData.panel_member_3_short || 'N/A'
                    ],
                    demo_marker_short_name: editData.demo_marker_short || 'N/A'
                });
            } catch (backendError) {
                console.warn("Backend save failed (endpoint might not exist yet):", backendError.message);
            }
            
            const pm1Email = editData.panel_member_1_short ? staffMaps.shortNameToEmailMap[editData.panel_member_1_short] : 'N/A';
            const pm2Email = editData.panel_member_2_short ? staffMaps.shortNameToEmailMap[editData.panel_member_2_short] : 'N/A';
            const pm3Email = editData.panel_member_3_short ? staffMaps.shortNameToEmailMap[editData.panel_member_3_short] : 'N/A';
            
            const updatedResults = assignmentResults.map(p => {
                if (p.project_id === project.project_id) {
                    return {
                        ...p,
                        panel_member_1_short: editData.panel_member_1_short || 'N/A',
                        panel_member_2_short: editData.panel_member_2_short || 'N/A',
                        panel_member_3_short: editData.panel_member_3_short || 'N/A',
                        demo_marker_short: editData.demo_marker_short || 'N/A',
                        pm1_email: pm1Email,
                        pm2_email: pm2Email,
                        pm3_email: pm3Email,
                        hidden_id_1: hiddenId1,
                        hidden_id_2: hiddenId2,
                        hidden_id_3: hiddenId3
                    };
                }
                return p;
            });
            
            setAssignmentResults(updatedResults);
            
            const newStaffMaps = await fetchStaffShortNameMap();
            const summary = calculateSummaryStats(updatedResults, newStaffMaps);
            setSummaryStats(summary);
            showToast('Panel assignments updated successfully!', 'success');

            await fetchConflictMatrix();
            
            setEditingId(null);
            setEditData({});
            
        } catch (error) {
            console.error("Error updating panel assignments:", error);
            showToast(`Error updating panel assignments: ${error.message}`, 'error');
        }
    };

    const handleEditChange = (field, value) => {
        setEditData(prev => ({ ...prev, [field]: value }));
    };

    useEffect(() => {
        fetchAssignmentResults();
    }, [globalYear]);

    const renderEditableCell = (project, field, label) => {
        if (editingId === project.project_id) {
            return (
                <div className="relative">
                    <input
                        type="text"
                        value={editData[field] || ''}
                        onChange={(e) => handleEditChange(field, e.target.value)}
                        className="w-full px-2 py-1 border border-blue-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="Enter short name"
                        list={`shortNames-${project.project_id}`}
                    />
                    <datalist id={`shortNames-${project.project_id}`}>
                        {availableShortNames.map(name => (
                            <option key={name} value={name} />
                        ))}
                    </datalist>
                    <div className="text-xs text-gray-500 mt-1">
                        Available: {availableShortNames.slice(0, 3).join(', ')}...
                    </div>
                </div>
            );
        }
        return (
            <div className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                {project[field] || 'N/A'}
            </div>
        );
    };

    return (
        <div className="space-y-6 p-6">
            <h3 className="text-3xl font-extrabold text-gray-900 border-b pb-2 flex items-center">
                Panel Assignment
            </h3>
            
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200">
                <p className="text-gray-700 mb-4">
                    This page assigns 3 unique Panel Markers (PMs) to each paired project.
                    <span className="block text-uon-blue font-medium mt-2">
                        💡 You can edit panel assignments by clicking the Edit button next to any project.
                        Only Panel Member 1-3 and DEMO Marker columns are editable.
                    </span>
                </p>

                <div className="flex flex-wrap gap-4 mt-4 mb-8">
                    {isYearEditable && (
                        <button 
                            onClick={handleRunAssignment} 
                            disabled={loading}
                            className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition duration-150"
                        >
                            {loading ? 'Processing...' : 'Generate Panel Assignments'}
                        </button>
                    )}
                    
                    <button 
                        onClick={handleDownloadCSV}
                        disabled={assignmentResults.length === 0 || loading}
                        className="px-6 py-3 bg-uon-blue text-white font-semibold rounded-lg shadow-md hover:bg-uon-navy transition flex items-center"
                    >
                        <Download className="w-4 h-4 mr-2" />
                        Download as CSV
                    </button>
                </div>

                <div className="flex space-x-4 border-b mb-6">
                    <button
                        onClick={() => setActiveTab('summary')}
                        className={`px-6 py-3 font-medium text-lg ${
                            activeTab === 'summary'
                                ? 'border-b-2 border-uon-blue text-uon-blue'
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        Workload Summary
                    </button>
                    <button
                        onClick={() => setActiveTab('pairings')}
                        className={`px-6 py-3 font-medium text-lg ${
                            activeTab === 'pairings'
                                ? 'border-b-2 border-uon-blue text-uon-blue'
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        Panel Pairings
                    </button>
                </div>
                
                {activeTab === 'summary' && (
                    <div className="animate-fadeIn">
                        {assignmentResults.length > 0 && summaryStats.panelStats.length > 0 ? (
                            <div>
                                <h4 className="font-bold text-xl text-gray-800 mb-4 flex items-center">
                                    <Users className="w-5 h-5 mr-2 text-uon-blue" />
                                    Panel Marker Workload Summary
                                </h4>
                                
                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6 shadow-sm">
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pb-6 border-b border-blue-200 border-dashed">
                                        <div className="text-center">
                                            <div className="text-3xl font-extrabold text-uon-blue">
                                                {summaryStats.averages.assignments.toFixed(1)}
                                            </div>
                                            <div className="text-sm font-medium text-gray-600 mt-1">Avg. Projects / Person</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-3xl font-extrabold text-uon-green">
                                                {summaryStats.averages.demoMarker.toFixed(1)}
                                            </div>
                                            <div className="text-sm font-medium text-gray-600 mt-1">Avg. Demo Assignments</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-3xl font-extrabold text-purple-600">
                                                {summaryStats.panelStats.length}
                                            </div>
                                            <div className="text-sm font-medium text-gray-600 mt-1">Total Panel Markers</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-3xl font-extrabold text-amber-600">
                                                {assignmentResults.length}
                                            </div>
                                            <div className="text-sm font-medium text-gray-600 mt-1">Total Projects Assigned</div>
                                        </div>
                                    </div>

                                    {conflictStats && (
                                        <div className="pt-6 flex flex-col md:flex-row items-center">
                                            <div className="text-center md:w-1/4 flex-shrink-0">
                                                <div className={`text-3xl font-black ${conflictStats.density_percentage > 15 ? 'text-red-600' : 'text-uon-blue'}`}>
                                                    {conflictStats.density_percentage}%
                                                </div>
                                                <div className="text-sm font-bold text-gray-800 uppercase tracking-wide mt-1">
                                                    Conflict Density
                                                </div>
                                                <div className="text-xs font-medium text-gray-500 mt-1">
                                                    {conflictStats.total_conflicts} clashes / {conflictStats.total_possible_pairs} pairs
                                                </div>
                                            </div>
                                            
                                            <div className="mt-4 md:mt-0 md:ml-6 md:pl-6 md:border-l border-blue-200 flex items-center">
                                                <p className="text-sm text-gray-600 leading-relaxed max-w-3xl">
                                                    <span className="font-bold text-uon-blue flex items-center mb-1">
                                                        💡 What does this mean?
                                                    </span>
                                                    This metric shows the percentage of project pairs that share at least one staff member. 
                                                    A lower density is better, as it means fewer scheduling bottlenecks during Demo Days. 
                                                    If this number turns <span className="text-red-600 font-semibold">red</span> (above 15%), the demo scheduling algorithm may struggle to find a perfect, gap-free fit.
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                
                                <div className="overflow-x-auto border border-gray-300 rounded-lg mb-6">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-100">
                                            <tr>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Panel Marker</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Short Name</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Email</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Total Assignments</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Supervisor Projects</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Demo Marker Projects</th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {summaryStats.panelStats.map((panel, index) => (
                                                <tr key={index} className="hover:bg-gray-50 transition duration-100">
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 font-medium">{panel.name}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700 font-semibold">{panel.shortName}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{panel.email}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-center">
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                                            {panel.totalAssignments}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-center">
                                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                                            panel.supervisorProjects > 0 
                                                            ? 'bg-amber-100 text-amber-800' 
                                                            : 'bg-gray-100 text-gray-800'
                                                        }`}>
                                                            {panel.supervisorProjects}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-center">
                                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                                            panel.demoMarkerProjects > 0 
                                                            ? 'bg-green-100 text-green-800' 
                                                            : 'bg-gray-100 text-gray-800'
                                                        }`}>
                                                            {panel.demoMarkerProjects}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-8 text-gray-500 border-2 border-dashed border-gray-300 rounded-lg">
                                No summary available. Run the algorithm to generate assignments.
                            </div>
                        )}
                    </div>
                )}
                
                {activeTab === 'pairings' && (
                    <div className="animate-fadeIn">
                        <div className="flex justify-between items-center mb-4">
                            <h4 className="font-bold text-xl text-gray-800">
                                Panel Assignment Results
                            </h4>
                            {assignmentResults.length > 0 && (
                                <span className="text-sm text-gray-600">
                                    Showing {assignmentResults.length} projects
                                </span>
                            )}
                        </div>
                        
                        {loading ? (
                            <div className="text-center py-8 text-gray-500">
                                Loading assignment results...
                            </div>
                        ) : assignmentResults.length === 0 ? (
                            <div className="text-center py-8 text-gray-500 border-2 border-dashed border-gray-300 rounded-lg">
                                No panel assignments found. Run the algorithm to generate assignments.
                            </div>
                        ) : (
                            <div>
                                <div className="overflow-x-auto border border-gray-300 rounded-lg">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-100">
                                            <tr>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">ID</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student Name</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Project Title</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Supervisor</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Course</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-blue-50">Panel Member 1 (Short)</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-blue-50">Panel Member 2 (Short)</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-blue-50">Panel Member 3 (Short)</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-green-50">DEMO Marker (Short)</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-purple-50">Hidden ID PM 1</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-purple-50">Hidden ID PM 2</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-purple-50">Hidden ID PM 3</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50">PM1 Email</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50">PM2 Email</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-gray-50">PM3 Email</th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider bg-amber-50">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {assignmentResults.map((project) => (
                                                <tr key={project.project_id} className="hover:bg-gray-50 transition duration-100">
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 font-mono">{project.student_id || 'N/A'}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{project.student_name || 'Unassigned'}</td>
                                                    <td className="px-4 py-3 text-sm text-gray-900 max-w-xs">
                                                        <div className="truncate" title={project.project_title}>
                                                            {project.project_title}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700 font-medium">{project.supervisor_short_name}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{project.course}</td>
                                                    
                                                    <td className="px-4 py-3 whitespace-nowrap bg-blue-50">{renderEditableCell(project, 'panel_member_1_short', 'Panel Member 1')}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap bg-blue-50">{renderEditableCell(project, 'panel_member_2_short', 'Panel Member 2')}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap bg-blue-50">{renderEditableCell(project, 'panel_member_3_short', 'Panel Member 3')}</td>
                                                    
                                                    <td className="px-4 py-3 whitespace-nowrap bg-green-50">{renderEditableCell(project, 'demo_marker_short', 'DEMO Marker')}</td>
                                                    
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-mono text-purple-600 bg-purple-50">{project.hidden_id_1 || 'N/A'}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-mono text-purple-600 bg-purple-50">{project.hidden_id_2 || 'N/A'}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-mono text-purple-600 bg-purple-50">{project.hidden_id_3 || 'N/A'}</td>
                                                    
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 bg-gray-50">{project.pm1_email || 'N/A'}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 bg-gray-50">{project.pm2_email || 'N/A'}</td>
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 bg-gray-50">{project.pm3_email || 'N/A'}</td>
                                                    
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium bg-amber-50">
                                                        {isYearEditable ? (
                                                            editingId === project.project_id ? (
                                                                <div className="flex space-x-2">
                                                                    <button onClick={() => handleEditSave(project)} className="text-green-600 hover:text-green-900 font-semibold px-3 py-1 bg-green-50 rounded border border-green-200 hover:bg-green-100">Save</button>
                                                                    <button onClick={handleEditCancel} className="text-red-600 hover:text-red-900 font-semibold px-3 py-1 bg-red-50 rounded border border-red-200 hover:bg-red-100">Cancel</button>
                                                                </div>
                                                            ) : (
                                                                <button onClick={() => handleEditStart(project)} className="text-indigo-600 hover:text-indigo-900 font-semibold px-3 py-1 bg-indigo-50 rounded border border-indigo-200 hover:bg-indigo-100">Edit</button>
                                                            )
                                                        ) : (
                                                            <span className="text-gray-400 italic flex items-center"><Lock className="w-3 h-3 mr-1" /> Locked</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="mt-4 text-sm text-gray-600">
                                    <p>
                                        Showing <strong>{assignmentResults.length}</strong> projects with panel assignments. 
                                        The <strong>DEMO Marker</strong> is always Panel Member 1 (highlighted in green).
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

const DemoSchedulingPage = ({ globalYear, isYearEditable }) => {
    const [schedule, setSchedule] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(false);
    
    const { showToast } = useToast();
    const [seedInput, setSeedInput] = useState('');
    const [runsInput, setRunsInput] = useState(7); 
    const [runReports, setRunReports] = useState([]); 
    const [showReportModal, setShowReportModal] = useState(false);
    const [showSubModal, setShowSubModal] = useState(false);
    const [activeTab, setActiveTab] = useState('generation'); 

    const [progress, setProgress] = useState(0);
    const [progressMessage, setProgressMessage] = useState('');

    const [editingId, setEditingId] = useState(null); 
    const [editForm, setEditForm] = useState({});
    
    const [allStaffShortNames, setAllStaffShortNames] = useState([]); 
    const [fullStaffList, setFullStaffList] = useState([]);           

    const [showAvailability, setShowAvailability] = useState(false);
    const [selectedAlgorithm, setSelectedAlgorithm] = useState('SA');

    const [settings, setSettings] = useState(null);
    const [loadingSettings, setLoadingSettings] = useState(true);

    useEffect(() => {
        fetchData();
        fetchStaffLists();
        fetchSettings();
    }, [globalYear]);

    const fetchSettings = async () => {
        setLoadingSettings(true);
        try {
            const response = await axios.get(`${API_BASE_URL}/constraints`);
            setSettings(response.data);
        } catch (error) {
            console.error("Error fetching constraints:", error);
            showToast('Failed to load constraints. Check backend connection.', 'error');
        } finally {
            setLoadingSettings(false);
        }
    };

    const handleSettingChange = (e) => {
        const { name, value, type } = e.target;
        setSettings(prev => ({
            ...prev,
            [name]: type === 'number' ? (value === '' ? '' : parseFloat(value)) : value,
        }));
    };

    const handleSettingSave = async (e) => {
        e.preventDefault();
        showToast('Saving settings...', 'info'); 

        try {
            const response = await axios.patch(`${API_BASE_URL}/constraints`, settings);
            showToast(response.data.message || 'Settings saved successfully!', 'success'); 
            fetchSettings(); 
        } catch (error) {
            const msg = error.response?.data?.message || 'Error saving settings. Check console.';
            showToast(msg, 'error'); 
            console.error("Save Error:", error.response?.data || error);
        }
    };

    const fetchStaffLists = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/data/staff`);
            const staffData = response.data.data || [];
            
            setFullStaffList(staffData);
            const shortNames = staffData.map(s => s.short_name).sort();
            setAllStaffShortNames(shortNames);
        } catch (error) {
            console.error("Error fetching staff:", error);
        }
    };

    const fetchData = async () => {
        try {
            const [schedRes, statsRes] = await Promise.all([
                axios.get(`${API_BASE_URL}/demo_schedule/results?year=${globalYear}`),
                axios.get(`${API_BASE_URL}/schedule/statistics?year=${globalYear}`)
            ]);
            setSchedule(schedRes.data.data);
            setStats(statsRes.data);
        } catch (error) {
            console.error("Error fetching schedule data:", error);
        }
    };

    const handleRunAlgorithm = async () => {
        if (!window.confirm("This will overwrite the current schedule. Are you sure?")) return;
        
        setLoading(true);
        setProgress(0);
        setProgressMessage('Initializing Generator...');

        try {
            const response = await fetch(`${API_BASE_URL}/algorithm/run_hh2_stream`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    seed: seedInput,
                    algorithm: selectedAlgorithm,
                    runs: runsInput,
                    year: globalYear
                })
            });

            const reader = response.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let done = false;

            while (!done) {
                const { value, done: readerDone } = await reader.read();
                done = readerDone;
                
                if (value) {
                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n\n');
                    
                    for (const line of lines) {
                        if (line.startsWith('data: ')) {
                            const dataStr = line.substring(6);
                            try {
                                const parsed = JSON.parse(dataStr);
                                
                                if (parsed.type === 'progress') {
                                    setProgress(parsed.percent);
                                    setProgressMessage(`${parsed.message} | Cost: ${parsed.cost}`);
                                } 
                                else if (parsed.type === 'done') {
                                    setProgress(100);
                                    showToast(`Success! Best Cost: ${parsed.final_cost} | Seed: ${parsed.seed}`, "success", 8000);
                                    if (!seedInput) setSeedInput(parsed.seed);
                                    
                                    if (parsed.all_results && parsed.all_results.length > 1) {
                                        const sortedResults = parsed.all_results.sort((a, b) => a.cost - b.cost);
                                        setRunReports(sortedResults);
                                        setShowReportModal(true);
                                    }
                                } 
                                else if (parsed.type === 'error') {
                                    showToast(parsed.message, 'error');
                                    setLoading(false);
                                }
                            } catch (e) {}
                        }
                    }
                }
            }
            fetchData();
        } catch (error) {
            showToast("Network error or algorithm failed.", "error");
        } finally {
            setLoading(false);
            setProgress(0); 
        }
    };

    const handleSubstitution = async (payload) => {
        try {
            const response = await axios.post(`${API_BASE_URL}/staff/substitute`, payload);
            showToast(response.data.message, 'success', 8000);
            if (response.data.warnings && response.data.warnings.length > 0) {
                 showToast(`Transfer complete but with role warnings. Check console.`, 'warning');
            }
            setShowSubModal(false);
            fetchStaffLists(); 
            fetchData();       
        } catch (error) {
            showToast(error.response?.data?.message || 'Substitution failed', 'error');
        }
    };

    const handleRevertSubstitution = async (logId) => {
        if(!window.confirm("Are you sure you want to revert this substitution? This will move workload back to the original staff member.")) return;
        try {
            const response = await axios.delete(`${API_BASE_URL}/staff/substitutions/${logId}`);
            showToast(response.data.message, 'success');
            setShowSubModal(false);
            fetchStaffLists();
            fetchData();
        } catch (error) {
            showToast(error.response?.data?.message || 'Revert failed', 'error');
        }
    };

    const handleEditStart = (row) => {
        setEditingId(row.id);
        setEditForm({ supervisor: row.supervisor, demo_marker: row.demo_marker });
    };

    const handleEditSave = async (originalRow) => {
        try {
             const response = await axios.put(`${API_BASE_URL}/demo_schedule/update`, {
                schedule_id: originalRow.id,
                new_supervisor: editForm.supervisor,
                new_marker: editForm.demo_marker
            });
            showToast(response.data.message, "success");
            setEditingId(null);
            fetchData(); 
        } catch (error) {
            showToast(error.response?.data?.message || "Update failed", "error");
        }
    };

    const groupedSchedule = schedule.reduce((acc, curr) => {
        const date = curr.time_slot.split(' ')[0];
        if (!acc[date]) acc[date] = [];
        acc[date].push(curr);
        return acc;
    }, {});
    
    const isSA = (stats?.total_projects > 130 && selectedAlgorithm === 'GD') || (stats?.total_projects <= 130 && selectedAlgorithm === 'SA');

    return (
        <div className="space-y-6 p-6">
            <h3 className="text-3xl font-extrabold text-gray-900 border-b pb-2 flex items-center">
                <Clock className="w-8 h-8 mr-3 text-uon-green" />
                Demo Scheduling
            </h3>

            <div className="flex space-x-4 border-b">
                <button
                    onClick={() => setActiveTab('generation')}
                    className={`px-6 py-3 font-medium text-lg ${
                        activeTab === 'generation'
                            ? 'border-b-2 border-uon-blue text-uon-blue'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                    Schedule Generation
                </button>
                <button
                    onClick={() => setActiveTab('constraints')}
                    className={`px-6 py-3 font-medium text-lg ${
                        activeTab === 'constraints'
                            ? 'border-b-2 border-uon-blue text-uon-blue'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                    Constraints
                </button>
                <button
                    onClick={() => setActiveTab('parameters')}
                    className={`px-6 py-3 font-medium text-lg ${
                        activeTab === 'parameters'
                            ? 'border-b-2 border-uon-blue text-uon-blue'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                    Algorithm Parameters
                </button>
            </div>

            {activeTab === 'generation' && (
                <div className="animate-fadeIn">
                    {stats && stats.has_schedule && (
                         <>
                             <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                                <div className="bg-white p-4 rounded-lg shadow border-l-4 border-uon-blue">
                                    <div className="text-sm text-gray-500">Total Projects</div>
                                    <div className="text-2xl font-bold">{stats.total_projects}</div>
                                </div>
                                <div className="bg-white p-4 rounded-lg shadow border-l-4 border-uon-green">
                                    <div className="text-sm text-gray-500">Workload Balance</div>
                                    <div className={`text-2xl font-bold ${stats.workload_balance_score < 70 ? 'text-amber-600' : 'text-green-600'}`}>
                                        {stats.workload_balance_score}%
                                    </div>
                                </div>
                                <div className="bg-white p-4 rounded-lg shadow border-l-4 border-indigo-500">
                                    <div className="text-sm text-gray-500">Avg. Wait Time</div>
                                    <div className="text-2xl font-bold">
                                        {stats.gap_stats.avg_wait_time} <span className="text-base font-normal text-gray-600">min</span>
                                    </div>
                                </div>
                                 <div className="bg-white p-4 rounded-lg shadow border-l-4 border-purple-500">
                                    <div className="text-sm text-gray-500">Day Dist</div>
                                    <div className="text-sm font-medium mt-1">
                                        {Object.entries(stats.day_distribution).map(([day, c]) => (
                                            <span key={day} className="block">{day}: {c}</span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                                    <div className="flex items-center justify-between mb-3">
                                        <h5 className="font-bold text-red-800 text-sm uppercase flex items-center">
                                            <AlertTriangle className="w-4 h-4 mr-2" />
                                            Worst Day Balance (Top 10)
                                        </h5>
                                    </div>
                                    <div className="bg-white rounded-md border border-red-100 max-h-48 overflow-y-auto">
                                        {stats.worst_balances && stats.worst_balances.length > 0 ? (
                                            <table className="min-w-full text-sm">
                                                <thead className="bg-red-50 text-xs text-red-800 uppercase sticky top-0">
                                                    <tr>
                                                        <th className="px-3 py-2 text-left">Staff</th>
                                                        <th className="px-3 py-2 text-right">Split</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {stats.worst_balances.map((item, idx) => (
                                                        <tr key={idx} className="hover:bg-red-50">
                                                            <td className="px-3 py-2 font-medium text-gray-700">{item.staff_name}</td>
                                                            <td className="px-3 py-2 text-right text-red-600 font-mono">{item.details}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        ) : (
                                            <div className="p-4 text-center text-gray-500 text-sm">No significant imbalances.</div>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
                                    <div className="flex items-center justify-between mb-3">
                                        <h5 className="font-bold text-amber-800 text-sm uppercase flex items-center">
                                            <Clock className="w-4 h-4 mr-2" />
                                            Biggest Wait Times (Top 10)
                                        </h5>
                                    </div>
                                    <div className="bg-white rounded-md border border-amber-100 max-h-48 overflow-y-auto">
                                        {stats.gap_stats.worst_gaps && stats.gap_stats.worst_gaps.length > 0 ? (
                                            <table className="min-w-full text-sm">
                                                <thead className="bg-amber-50 text-xs text-amber-800 uppercase sticky top-0">
                                                    <tr>
                                                        <th className="px-3 py-2 text-left">Staff</th>
                                                        <th className="px-3 py-2 text-right">Idle Time</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {stats.gap_stats.worst_gaps.map((item, idx) => (
                                                        <tr key={idx} className="hover:bg-amber-50">
                                                            <td className="px-3 py-2 font-medium text-gray-700">{item.staff_name}</td>
                                                            <td className="px-3 py-2 text-right text-amber-700 font-mono">{item.gap_minutes} min</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        ) : (
                                            <div className="p-4 text-center text-gray-500 text-sm">No gaps found!</div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200">
                        <div className="flex flex-col xl:flex-row justify-between items-start mb-8 gap-6">
                            <div className="text-gray-700 max-w-lg xl:max-w-xl">
                                <p className="mb-2">Generates a conflict-free schedule optimising for:</p>
                                <div className="flex flex-wrap gap-4 mb-3">
                                    <span className="text-sm text-green-600 font-medium flex items-center">
                                        <span className="mr-1">✔</span> Consecutive slots
                                    </span>
                                    <span className="text-sm text-blue-600 font-medium flex items-center">
                                        <span className="mr-1">✔</span> Balanced Day Workload
                                    </span>
                                </div>
                                <div className="inline-flex items-start sm:items-center bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 rounded-md shadow-sm">
                                    <span className="mr-2 text-base leading-none">💡</span>
                                    <span><strong>Tip:</strong> Use <strong>GD</strong> for ≤ 130 projects, and <strong>SA</strong> for &gt; 130 projects.</span>
                                </div>
                            </div>
                            
                            {isYearEditable ? (
                                <div className="flex flex-col sm:flex-row flex-wrap items-end gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200 shadow-sm w-full xl:w-auto relative pb-5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            onClick={() => setShowSubModal(true)}
                                            className="h-10 px-3 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 flex items-center shadow-sm transition"
                                            title="Replace a staff member who cannot attend"
                                        >
                                            <Users className="w-4 h-4 sm:mr-2 text-gray-500" />
                                            <span className="hidden sm:inline">Configure Availability</span>
                                            <span className="sm:hidden">Availability</span>
                                        </button>

                                        <button
                                            onClick={() => setShowAvailability(true)}
                                            className="h-10 px-3 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 flex items-center shadow-sm transition"
                                            title="Set unavailable times for staff"
                                        >
                                            <Calendar className="w-4 h-4 sm:mr-2 text-gray-500" />
                                            <span className="hidden sm:inline">Manage Availability</span>
                                            <span className="sm:hidden">Manage</span>
                                        </button>
                                    </div>

                                    <div className="hidden sm:block w-px h-10 bg-gray-300 mx-1"></div>

                                    <div className="flex flex-col">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Random Seed</label>
                                        <input 
                                            type="number" 
                                            placeholder="Auto" 
                                            value={seedInput}
                                            onChange={(e) => setSeedInput(e.target.value)}
                                            className="h-10 px-3 border border-gray-300 rounded-lg text-sm w-20 focus:ring-uon-green focus:border-uon-green shadow-sm"
                                        />
                                    </div>

                                    <div className="flex flex-col relative group">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Algorithm</label>
                                        <select 
                                            value={selectedAlgorithm}
                                            onChange={(e) => setSelectedAlgorithm(e.target.value)}
                                            className={`h-10 px-3 border rounded-lg text-sm focus:ring-uon-green focus:border-uon-green shadow-sm cursor-pointer ${
                                                isSA ? 'border-amber-400 bg-amber-50 text-amber-900' : 'border-gray-300 bg-white'
                                            }`}
                                        >
                                            <option value="SA">Simulated Annealing</option>
                                            <option value="GD">Great Deluge</option>
                                        </select>
                                        <div className="absolute -bottom-4 left-0 w-full">
                                            <span className={`text-[9px] font-medium leading-tight whitespace-nowrap ${isSA ? 'text-amber-600' : 'text-gray-500'}`}>
                                                {stats?.total_projects 
                                                    ? stats.total_projects > 130 
                                                        ? "SA recommended (>130)" 
                                                        : "GD recommended (≤130)"
                                                    : "SA for >130, GD for ≤130"}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex flex-col">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">runs</label>
                                        <input 
                                            type="number" 
                                            min="1" max="50"
                                            value={runsInput}
                                            onChange={(e) => setRunsInput(e.target.value)}
                                            disabled={!!seedInput}
                                            className="h-10 px-3 border border-gray-300 rounded-lg text-sm w-20 focus:ring-uon-green focus:border-uon-green disabled:bg-gray-100 disabled:text-gray-400 shadow-sm"
                                        />
                                    </div>

                                    <div className="ml-auto sm:ml-2">
                                        {loading ? (
                                            <div className="w-full sm:w-48 px-4 bg-gray-100 rounded-lg border border-gray-200 h-10 flex flex-col justify-center shadow-sm">
                                                <div className="flex justify-between text-[10px] mb-1 font-semibold text-gray-600">
                                                    <span className="truncate mr-2">{progressMessage}</span>
                                                    <span>{Math.round(progress)}%</span>
                                                </div>
                                                <div className="w-full bg-gray-300 rounded-full h-1.5 overflow-hidden">
                                                    <div className="bg-uon-green h-1.5 rounded-full transition-all duration-200 ease-out" style={{ width: `${progress}%` }}></div>
                                                </div>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={handleRunAlgorithm}
                                                className="h-10 px-6 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition flex items-center justify-center w-full sm:w-auto"
                                            >
                                                Run Optimiser
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-red-50 text-red-800 p-4 rounded-lg flex items-center border border-red-200 h-fit">
                                    <Lock className="w-5 h-5 mr-3 flex-shrink-0" />
                                    <span><strong>Read-Only Mode:</strong> This academic year is archived. Schedule generation and availability management are locked to preserve historical records.</span>
                                </div>
                            )}

                        </div>

                        <div className="space-y-8">
                            {Object.keys(groupedSchedule).sort().map(date => (
                                <div key={date} className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden">
                                    <div className="bg-uon-navy px-4 py-2 text-white font-bold">{date}</div>
                                    <div className="overflow-x-auto">
                                        <table className="min-w-full divide-y divide-gray-200">
                                            <thead className="bg-gray-100">
                                                <tr>
                                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 w-32">Time</th>
                                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 w-32">Computer</th>
                                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Project</th>
                                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 w-48">Supervisor</th>
                                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 w-48">Marker</th>
                                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 w-24">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white divide-y divide-gray-200">
                                                {groupedSchedule[date].map(row => (
                                                    <tr key={row.id} className="hover:bg-blue-50">
                                                        <td className="px-4 py-2 text-sm font-mono text-uon-blue font-bold">{row.time_slot.split(' ')[1]}</td>
                                                        <td className="px-4 py-2 text-sm">{row.computer}</td>
                                                        <td className="px-4 py-2 text-sm truncate max-w-xs" title={row.project_title}>{row.project_title}</td>
                                                        <td className="px-4 py-2 text-sm text-gray-600">
                                                            {editingId === row.id ? (
                                                                <select 
                                                                    className="border rounded px-2 py-1 text-xs w-full bg-white"
                                                                    value={editForm.supervisor}
                                                                    onChange={(e) => setEditForm({...editForm, supervisor: e.target.value})}
                                                                >
                                                                    {allStaffShortNames.map(s => <option key={s} value={s}>{s}</option>)}
                                                                </select>
                                                            ) : row.supervisor}
                                                        </td>
                                                        <td className="px-4 py-2 text-sm text-gray-600">
                                                            {editingId === row.id ? (
                                                                <select 
                                                                    className="border rounded px-2 py-1 text-xs w-full bg-white"
                                                                    value={editForm.demo_marker}
                                                                    onChange={(e) => setEditForm({...editForm, demo_marker: e.target.value})}
                                                                >
                                                                    {allStaffShortNames.map(s => <option key={s} value={s}>{s}</option>)}
                                                                </select>
                                                            ) : row.demo_marker}
                                                        </td>
                                                        <td className="px-4 py-2 text-sm text-gray-600">
                                                            {isYearEditable ? (
                                                                editingId === row.id ? (
                                                                    <div className="flex space-x-3">
                                                                        <button onClick={() => handleEditSave(row)} className="text-green-600 hover:text-green-800 font-bold text-xs uppercase">Save</button>
                                                                        <button onClick={() => setEditingId(null)} className="text-red-500 hover:text-red-700 font-bold text-xs uppercase">Cancel</button>
                                                                    </div>
                                                                ) : (
                                                                    <button onClick={() => handleEditStart(row)} className="text-indigo-600 hover:text-indigo-800 transition p-1 rounded hover:bg-indigo-50" title="Swap Supervisor or Marker">
                                                                        <Edit className="w-4 h-4" />
                                                                    </button>
                                                                )
                                                            ) : (
                                                                <Lock className="w-4 h-4 text-gray-400" />
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'constraints' && (
                <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200 animate-fadeIn">
                    <p className="text-gray-600 mb-6">
                        Configure the global parameters that define the demonstration window, slot lengths, breaks, and parallel capacity.
                    </p>
                    {loadingSettings ? (
                        <div className="text-center text-gray-500 py-4">Loading Constraint Settings...</div>
                    ) : (
                        <form onSubmit={handleSettingSave} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <ConstraintInputField label="Demo Day 1" name="demo_day_1" type="date" icon={Calendar} hint="Format: YYYY-MM-DD" value={settings?.demo_day_1} onChange={handleSettingChange} />
                                <ConstraintInputField label="Demo Day 2" name="demo_day_2" type="date" icon={Calendar} hint="Format: YYYY-MM-DD" value={settings?.demo_day_2} onChange={handleSettingChange} />
                                
                                <ConstraintInputField label="Start Time" name="demo_start_time" type="time" icon={Clock} hint="Format: HH:MM" value={settings?.demo_start_time} onChange={handleSettingChange} />
                                <ConstraintInputField label="End Time" name="demo_end_time" type="time" icon={Clock} hint="Format: HH:MM" value={settings?.demo_end_time} onChange={handleSettingChange} />
                                
                                <ConstraintInputField label="Break Start" name="break_start_time" type="time" icon={Clock} hint="e.g., 12:00" value={settings?.break_start_time} onChange={handleSettingChange} />
                                <ConstraintInputField label="Break End" name="break_end_time" type="time" icon={Clock} hint="e.g., 13:00" value={settings?.break_end_time} onChange={handleSettingChange} />

                                <ConstraintInputField label="Slot Length (mins)" name="slot_length_minutes" type="number" icon={Clock} hint="e.g., 30 mins" value={settings?.slot_length_minutes} onChange={handleSettingChange} />
                                <ConstraintInputField label="Max Parallel Sessions" name="max_parallel_sessions" type="number" icon={Users} hint="Max demos at any time" value={settings?.max_parallel_sessions} onChange={handleSettingChange} />

                                <ConstraintInputField label="Workload Threshold" name="workload_threshold" type="number" icon={Users} hint="≤ this number = Consolidate Days" value={settings?.workload_threshold} onChange={handleSettingChange} />
                            </div>
                            <div className="border-t pt-4 flex justify-end">
                                {isYearEditable ? (
                                    <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition duration-150">
                                        Save Constraints
                                    </button>
                                ) : (
                                    <div className="text-red-600 text-sm font-semibold flex items-center">
                                        <Lock className="w-4 h-4 mr-1" /> Cannot edit global constraints in historical view.
                                    </div>
                                )}
                            </div>
                        </form>
                    )}
                </div>
            )}

            {activeTab === 'parameters' && (
                <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200 animate-fadeIn">
                    <p className="text-gray-600 mb-6">
                        Fine-tune the mathematical parameters that govern how the Simulated Annealing and Great Deluge algorithms search for the optimal schedule.
                    </p>
                    {loadingSettings ? (
                        <div className="text-center text-gray-500 py-4">Loading Parameter Settings...</div>
                    ) : (
                        <form onSubmit={handleSettingSave} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-blue-50 p-6 rounded-lg border border-blue-200 shadow-sm space-y-4">
                                    <h5 className="font-semibold text-blue-800 border-b border-blue-200 pb-2 text-lg">Simulated Annealing</h5>
                                    <ConstraintInputField label="Initial Temp" name="sa_initial_temperature" type="number" step="any" hint="Default: 8000" value={settings?.sa_initial_temperature} onChange={handleSettingChange} />
                                    <ConstraintInputField label="Cooling Rate" name="sa_cooling_rate" type="number" step="any" hint="Default: 0.998 (Closer to 1 = slower/better)" value={settings?.sa_cooling_rate} onChange={handleSettingChange} />
                                    <ConstraintInputField label="Iterations" name="sa_iterations" type="number" step="1" hint="Default: 7000" value={settings?.sa_iterations} onChange={handleSettingChange} />
                                </div>

                                <div className="bg-green-50 p-6 rounded-lg border border-green-200 shadow-sm space-y-4">
                                    <h5 className="font-semibold text-green-800 border-b border-green-200 pb-2 text-lg">Great Deluge</h5>
                                    <ConstraintInputField label="Water Level Multiplier" name="gd_water_level_multiplier" type="number" step="any" hint="Default: 1.05 (+5% above initial cost)" value={settings?.gd_water_level_multiplier} onChange={handleSettingChange} />
                                    <ConstraintInputField label="Iterations" name="gd_iterations" type="number" step="1" hint="Default: 7000" value={settings?.gd_iterations} onChange={handleSettingChange} />
                                </div>
                            </div>
                            <div className="border-t pt-4 flex justify-end">
                                {isYearEditable ? (
                                    <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition duration-150">
                                        Save Algorithm Parameters
                                    </button>
                                ) : (
                                    <div className="text-red-600 text-sm font-semibold flex items-center">
                                        <Lock className="w-4 h-4 mr-1" /> Cannot edit parameters in historical view.
                                    </div>
                                )}
                            </div>
                        </form>
                    )}
                </div>
            )}
            
            {showSubModal && (
                <SubstitutionModal 
                    staffList={fullStaffList} 
                    onClose={() => setShowSubModal(false)}
                    onSave={handleSubstitution}
                    onRevert={handleRevertSubstitution}
                />
            )}

            {showReportModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 transition-opacity duration-300">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 transform scale-100 transition-transform duration-300 flex flex-col max-h-[80vh]">
                        <div className="flex justify-between items-center border-b pb-3 mb-4">
                            <h3 className="text-xl font-bold text-gray-800">Optimisation Report</h3>
                            <button onClick={() => setShowReportModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl font-bold leading-none">&times;</button>
                        </div>
                        <p className="text-sm text-gray-600 mb-4">
                            Out of {runReports.length} total iterations, the algorithm applied the schedule with the lowest penalty cost. Below are the results sorted by performance:
                        </p>
                        <div className="overflow-y-auto flex-1 border border-gray-200 rounded-lg">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50 sticky top-0">
                                    <tr>
                                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Rank</th>
                                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Seed</th>
                                        <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Penalty Cost</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {runReports.map((report, index) => (
                                        <tr key={index} className={index === 0 ? "bg-green-50" : "hover:bg-gray-50"}>
                                            <td className="px-4 py-2 text-sm text-gray-900 font-medium">{index === 0 ? "🏆 Best" : `#${index + 1}`}</td>
                                            <td className="px-4 py-2 text-sm font-mono text-uon-blue">{report.seed}</td>
                                            <td className={`px-4 py-2 text-sm text-right font-bold ${index === 0 ? 'text-green-700' : 'text-gray-700'}`}>{report.cost}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="mt-4 pt-4 border-t flex justify-end">
                            <button onClick={() => setShowReportModal(false)} className="px-6 py-2 bg-uon-blue text-white font-semibold rounded-lg shadow-md hover:bg-uon-navy transition duration-150">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {showAvailability && (
                <AvailabilityManager staffList={fullStaffList} onClose={() => setShowAvailability(false)} />
            )}
        </div>
    );
};

const FileProcessorPage = ({ globalYear, isYearEditable }) => {
    const [nottinghamFile, setNottinghamFile] = useState(null);
    const [moodleFile, setMoodleFile] = useState(null);
    const [courseCode, setCourseCode] = useState('COMP3003');
    const [selectedOrientation, setSelectedOrientation] = useState('supervisor');
    const [processing, setProcessing] = useState(false);
    const { showToast } = useToast(); 

    const handleNottinghamFile = (e) => {
        const file = e.target.files[0];
        if (file && file.name.toLowerCase().endsWith('.csv')) {
            setNottinghamFile(file);
        } else {
            showToast('Please select a valid CSV file for Nottingham Hub', 'error');
        }
    };

    const handleMoodleFile = (e) => {
        const file = e.target.files[0];
        if (file && file.name.toLowerCase().endsWith('.csv')) {
            setMoodleFile(file);
        } else {
            showToast('Please select a valid CSV file for Moodle PAS', 'error');
        }
    };

    const handleProcessAndDownload = async () => {
        if (!nottinghamFile || !moodleFile) {
            showToast('Please select both CSV files', 'error'); 
            return;
        }

        setProcessing(true);
        showToast('Processing files... This may take a moment.', 'info');

        const formData = new FormData();
        formData.append('nottingham_file', nottinghamFile);
        formData.append('moodle_file', moodleFile);
        formData.append('course_code', courseCode);
        formData.append('selected_orientation', selectedOrientation);
        formData.append('year', globalYear);

        try {
            const response = await axios.post(`http://127.0.0.1:5000/process/files`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 30000
            });

            const { filename, csv_content, success_count, total_rows, errors} = response.data;

            const blob = new Blob([csv_content], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            let messageText = '';
            let messageType = 'success';

            if (success_count > 0) {
                messageText = `File downloaded successfully! Processed ${success_count} out of ${total_rows} students.`;
                
                if (errors.length > 0) {
                    messageText += ` ${errors.length} errors occurred during processing.`;
                    messageType = 'warning';
                    
                    const errorPreview = errors.slice(0, 3).join('\n');
                    if (errors.length > 3) {
                        messageText += `\n\nFirst 3 errors:\n${errorPreview}\n\n... and ${errors.length - 3} more errors. Check console for full details.`;
                    } else {
                        messageText += `\n\nErrors:\n${errorPreview}`;
                    }
                    console.log('All processing errors:', errors);
                }
            } else {
                messageText = `File downloaded but contains only headers. No valid student records were found.`;
                messageType = 'warning';
                
                if (errors.length > 0) {
                    messageText += `\n\nErrors encountered:\n${errors.slice(0, 5).join('\n')}`;
                    if (errors.length > 5) {
                        messageText += `\n... and ${errors.length - 5} more errors.`;
                    }
                }
            }

            showToast(messageText, messageType, 8000); 

        } catch (error) {
            console.error("File Processing Error:", error);
            
            let errorMessage = 'Error processing files. ';
            
            if (error.response) {
                const errorData = error.response.data;
                if (errorData.errors && errorData.errors.length > 0) {
                    errorMessage += `\n\nProcessing errors:\n${errorData.errors.slice(0, 5).join('\n')}`;
                    if (errorData.errors.length > 5) {
                        errorMessage += `\n... and ${errorData.errors.length - 5} more errors.`;
                    }
                } else {
                    errorMessage += errorData.message || `Server error: ${error.response.status}`;
                }
            } else if (error.request) {
                errorMessage += 'No response from server. Please check if the backend is running.';
            } else {
                errorMessage += error.message;
            }
            
            if (selectedOrientation === 'panel_marker') {
                errorMessage += '\n\nFor panel marker files, ensure you have run the Panel Assignment algorithm first from the "Panel Assignment" page.';
            }
            
            showToast(errorMessage, 'error', 10000);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="space-y-6 p-6">
            <h3 className="text-3xl font-extrabold text-gray-900 border-b pb-2 flex items-center">
                <FileText className="w-8 h-8 mr-3 text-uon-blue" />
                File Processor
            </h3>
            
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200">
                <p className="text-gray-700 mb-6">
                    Combine Nottingham Hub and Moodle PAS CSV files to generate organised grouping reports by course and orientation.
                    <strong className="block mt-2 text-uon-blue">
                        Note: For Panel Marker files, you must run the Panel Assignment algorithm first.
                    </strong>
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        <h4 className="text-lg font-semibold text-uon-blue">Upload Files</h4>
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Nottingham Hub File
                            </label>
                            <input
                                type="file"
                                accept=".csv"
                                onChange={handleNottinghamFile}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-uon-blue file:text-white hover:file:bg-uon-navy"
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                Must contain: Student ID, Surname, First Name, Email columns
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Moodle PAS File
                            </label>
                            <input
                                type="file"
                                accept=".csv"
                                onChange={handleMoodleFile}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-uon-green file:text-white hover:file:bg-green-700"
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                Must contain: SignupSheet, ID number, Email address columns
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Moodle Course ID Entry
                            </label>
                            <input
                                type="text"
                                value={courseCode}
                                onChange={(e) => setCourseCode(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue"
                                placeholder="e.g., XXXXM...."
                            />
                        </div>
                    </div>

                    <div className="space-y-6">
                        <h4 className="text-lg font-semibold text-uon-green">Download Options</h4>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Grouping Orientation
                            </label>
                            <select
                                value={selectedOrientation}
                                onChange={(e) => setSelectedOrientation(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue"
                            >
                                <option value="supervisor">Supervisor Oriented</option>
                                <option value="panel_marker">Panel Marker Oriented</option>
                            </select>
                            {selectedOrientation === 'panel_marker' && (
                                <p className="mt-1 text-xs text-amber-600">
                                    Requires Panel Assignment algorithm to be run first
                                </p>
                            )}
                        </div>

                        <button
                            onClick={handleProcessAndDownload}
                            disabled={processing || !nottinghamFile || !moodleFile || !courseCode.trim()}
                            className="w-full px-6 py-3 bg-uon-green text-white font-semibold rounded-lg shadow-md hover:bg-uon-light-green transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
                        >
                            {processing ? (
                                <>
                                    <Upload className="w-5 h-5 mr-2 animate-spin" />
                                    Processing...
                                </>
                            ) : (
                                <>
                                    <Download className="w-5 h-5 mr-2" />
                                    Download {courseCode || 'Course'} {selectedOrientation === 'supervisor' ? 'Supervisor' : 'Panel Marker'} Grouping
                                </>
                            )}
                        </button>

                        <div className="text-sm text-gray-600 space-y-2">
                            <div className={`flex items-center ${nottinghamFile ? 'text-green-600' : 'text-gray-400'}`}>
                                <FileText className="w-4 h-4 mr-2" />
                                Nottingham Hub: {nottinghamFile ? nottinghamFile.name : 'No file selected'}
                            </div>
                            <div className={`flex items-center ${moodleFile ? 'text-green-600' : 'text-gray-400'}`}>
                                <FileText className="w-4 h-4 mr-2" />
                                Moodle PAS: {moodleFile ? moodleFile.name : 'No file selected'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const ConflictDetectorPage = ({ globalYear, isYearEditable }) => {
    const [activeSection, setActiveSection] = useState('templates');
    const [markingBandsFile, setMarkingBandsFile] = useState(null);
    const [supervisorMarksFile, setSupervisorMarksFile] = useState(null);
    const [processing, setProcessing] = useState(false);
    const { showToast } = useToast();
    const [downloadingTemplates, setDownloadingTemplates] = useState(false);
    
    const [level3Links, setLevel3Links] = useState({
        dissertation: 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523375',
        video: 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523377',
        material: 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523378'
    });
    
    const [level4Links, setLevel4Links] = useState({
        dissertation: 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523382',
        video: 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523384',
        material: 'https://moodle.nottingham.ac.uk/mod/assign/view.php?id=6523385'
    });

    const handleDownloadTemplates = async () => {
        setDownloadingTemplates(true);
        showToast('Generating marking templates...', 'info');

        try {
            const response = await axios.post(`${API_BASE_URL}/conflict/download_templates`, {
                level3_links: level3Links,
                level4_links: level4Links,
                year: globalYear
            }, {
                responseType: 'blob'
            });

            const contentType = response.headers['content-type'];
            if (contentType && contentType.includes('application/json')) {
                const text = await response.data.text();
                const errorData = JSON.parse(text);
                throw new Error(errorData.message || 'Unknown error');
            }

            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'marking_templates.zip');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            showToast('Marking templates downloaded successfully!', 'success'); 
        } catch (error) {
            console.error("Template Download Error:", error);
            let errorMsg = 'Error downloading templates. ';
            
            if (error.response) {
                try {
                    const text = await error.response.data.text();
                    const errorData = JSON.parse(text);
                    errorMsg += errorData.message || `Server error: ${error.response.status}`;
                } catch {
                    errorMsg += `Server error: ${error.response.status}`;
                }
            } else if (error.message) {
                errorMsg += error.message;
            }
            
            showToast(errorMsg, 'error');
        } finally {
            setDownloadingTemplates(false);
        }
    };

    const handleLinkChange = (level, type, value) => {
        if (level === 'level3') {
            setLevel3Links(prev => ({ ...prev, [type]: value }));
        } else {
            setLevel4Links(prev => ({ ...prev, [type]: value }));
        }
    };

    const renderLinkInputs = () => (
        <div className="bg-gray-50 p-6 rounded-lg border border-gray-200 mb-6">
            <h4 className="text-lg font-semibold text-gray-800 mb-4">Configure Moodle Links</h4>
            <p className="text-sm text-gray-600 mb-4">
                These links will appear in the downloaded Excel templates. Update them each year as needed.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                    <h5 className="font-medium text-gray-700 border-b pb-2">Level 3 (COMP3003) Links</h5>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Dissertations Link</label>
                        <input
                            type="url"
                            value={level3Links.dissertation}
                            onChange={(e) => handleLinkChange('level3', 'dissertation', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                            placeholder="https://moodle.nottingham.ac.uk/mod/assign/view.php?id=XXXX"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Demonstration Videos Link</label>
                        <input
                            type="url"
                            value={level3Links.video}
                            onChange={(e) => handleLinkChange('level3', 'video', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                            placeholder="https://moodle.nottingham.ac.uk/mod/assign/view.php?id=XXXX"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Supplementary Material Link</label>
                        <input
                            type="url"
                            value={level3Links.material}
                            onChange={(e) => handleLinkChange('level3', 'material', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                            placeholder="https://moodle.nottingham.ac.uk/mod/assign/view.php?id=XXXX"
                        />
                    </div>
                </div>
                
                <div className="space-y-4">
                    <h5 className="font-medium text-gray-700 border-b pb-2">Level 4 (MSci) Links</h5>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Dissertations Link</label>
                        <input
                            type="url"
                            value={level4Links.dissertation}
                            onChange={(e) => handleLinkChange('level4', 'dissertation', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                            placeholder="https://moodle.nottingham.ac.uk/mod/assign/view.php?id=XXXX"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Demonstration Videos Link</label>
                        <input
                            type="url"
                            value={level4Links.video}
                            onChange={(e) => handleLinkChange('level4', 'video', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                            placeholder="https://moodle.nottingham.ac.uk/mod/assign/view.php?id=XXXX"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Supplementary Material Link</label>
                        <input
                            type="url"
                            value={level4Links.material}
                            onChange={(e) => handleLinkChange('level4', 'material', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                            placeholder="https://moodle.nottingham.ac.uk/mod/assign/view.php?id=XXXX"
                        />
                    </div>
                </div>
            </div>
            
            <div className="mt-4 text-sm text-gray-500">
                <p>💡 Tip: These URLs are typically Moodle assignment links. Update the ID numbers each academic year.</p>
            </div>
        </div>
    );

    const handleMarkingBandsFile = (e) => {
        const file = e.target.files[0];
        const allowedExtensions = ['.xlsx', '.zip'];
        const fileExt = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
        
        if (file && allowedExtensions.includes(fileExt)) {
            setMarkingBandsFile(file);
        } else {
            showToast('Please select a valid Excel (.xlsx) or ZIP file', 'error');
        }
    };

    const handleSupervisorMarksFile = (e) => {
        const file = e.target.files[0];
        const allowedExtensions = ['.xlsx'];
        const fileExt = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
        
        if (file && allowedExtensions.includes(fileExt)) {
            setSupervisorMarksFile(file);
        } else {
            showToast('Please select a valid Excel (.xlsx)', 'error');
        }
    };

    const handleDetectConflicts = async () => {
        if (!markingBandsFile || !supervisorMarksFile) {
            showToast('Please select both files', 'error');
            return;
        }

        setProcessing(true);
        showToast('Detecting conflicts...', 'info');

        const formData = new FormData();
        formData.append('marking_bands_file', markingBandsFile);
        formData.append('supervisor_marks_file', supervisorMarksFile);
        formData.append('year', globalYear);

        try {
            const response = await axios.post(`${API_BASE_URL}/detect/conflicts`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                responseType: 'blob'
            });

            const contentType = response.headers['content-type'];
            if (contentType && contentType.includes('application/json')) {
                const text = await response.data.text();
                const errorData = JSON.parse(text);
                throw new Error(errorData.message || 'Unknown error');
            }

            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'marking_conflicts_report.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            showToast('Conflict report downloaded successfully!', 'success');
        } catch (error) {
            console.error("Conflict Detection Error:", error);
            let errorMsg = 'Error detecting conflicts. ';
            
            if (error.response) {
                try {
                    const text = await error.response.data.text();
                    const errorData = JSON.parse(text);
                    errorMsg += errorData.message || `Server error: ${error.response.status}`;
                } catch {
                    errorMsg += `Server error: ${error.response.status}`;
                }
            } else if (error.message) {
                errorMsg += error.message;
            }
            
            showToast(errorMsg, 'error');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="space-y-6 p-6">
            <h3 className="text-3xl font-extrabold text-gray-900 border-b pb-2 flex items-center">
                <AlertTriangle className="w-8 h-8 mr-3 text-red-500" />
                Conflict Detector
            </h3>
            
            <div className="flex space-x-4 border-b">
                <button
                    onClick={() => setActiveSection('templates')}
                    className={`px-6 py-3 font-medium text-lg ${
                        activeSection === 'templates'
                            ? 'border-b-2 border-uon-blue text-uon-blue'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                    📥 Download Marking Templates
                </button>
                <button
                    onClick={() => setActiveSection('detection')}
                    className={`px-6 py-3 font-medium text-lg ${
                        activeSection === 'detection'
                            ? 'border-b-2 border-uon-blue text-uon-blue'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                >
                    🔍 Detect Marking Conflicts
                </button>
            </div>

            {activeSection === 'templates' && (
                <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200">
                    <div className="text-center mb-6">
                        <div className="bg-blue-50 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                            <Download className="w-8 h-8 text-blue-500" />
                        </div>
                        <h4 className="text-2xl font-bold text-gray-800 mb-2">Download Marking Templates</h4>
                        <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                            Generate and download CSV marking templates for all panel markers.
                        </p>
                    </div>
                    
                    {renderLinkInputs()}
                    
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6 text-left">
                        <h5 className="font-semibold text-blue-800 mb-2">What's included:</h5>
                        <ul className="text-sm text-blue-700 space-y-1">
                            <li>• Separate Excel file for each panel marker (named with their hidden ID)</li>
                            <li>• Student ID, Name, Surname, and Course pre-filled</li>
                            <li>• Columns for overall band marks and individual criteria marks</li>
                            <li>• All files packaged in a single ZIP download</li>
                            <li>• Custom Moodle links as configured above</li>
                        </ul>
                    </div>

                    <div className="text-center">
                        <button
                            onClick={handleDownloadTemplates}
                            disabled={downloadingTemplates}
                            className="px-8 py-4 bg-uon-blue text-white font-semibold rounded-lg shadow-md hover:bg-uon-navy transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center mx-auto text-lg"
                        >
                            {downloadingTemplates ? (
                                <>
                                    <Download className="w-5 h-5 mr-2 animate-spin" />
                                    Generating Templates...
                                </>
                            ) : (
                                <>
                                    <Download className="w-5 h-5 mr-2" />
                                    Download All Marking Templates (.ZIP)
                                </>
                            )}
                        </button>
                        <p className="text-sm text-gray-500 mt-4">
                            💡 Make sure you have run the Panel Assignment algorithm first to generate the templates.
                        </p>
                    </div>
                </div>
            )}

            {activeSection === 'detection' && (
                <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="space-y-6">
                            <h4 className="text-xl font-semibold text-uon-blue">Upload Marking Files</h4>
                            
                            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 hover:border-uon-blue transition-colors">
                                <div className="text-center">
                                    <FileText className="w-12 h-12 text-uon-blue mx-auto mb-3" />
                                    <h5 className="font-semibold text-gray-800 mb-2">Panel Members' Marking Bands</h5>
                                    <p className="text-sm text-gray-600 mb-4">
                                        Upload the filled marking templates (ZIP file with all CSVs or single CSV)
                                    </p>
                                    <input
                                        type="file"
                                        accept=".xlsx,.zip"
                                        onChange={handleMarkingBandsFile}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-uon-blue file:text-white hover:file:bg-uon-light-blue"
                                    />
                                    <p className="mt-2 text-xs text-gray-500">
                                        Accepts: Excel (.xlsx) or ZIP containing Excel files
                                    </p>
                                </div>
                            </div>

                            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 hover:border-uon-blue transition-colors">
                                <div className="text-center">
                                    <FileText className="w-12 h-12 text-purple-500 mx-auto mb-3" />
                                    <h5 className="font-semibold text-gray-800 mb-2">Supervisors' Raw Marks</h5>
                                    <p className="text-sm text-gray-600 mb-4">
                                        Upload CSV file with supervisors' raw percentage marks
                                    </p>
                                    <input
                                        type="file"
                                        accept=".xlsx"
                                        onChange={handleSupervisorMarksFile}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-uon-blue focus:border-uon-blue file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-uon-green file:text-white hover:file:bg-uon-light-green"
                                    />
                                    <p className="mt-2 text-xs text-gray-500">
                                        Accepts: Excel (.xlsx) file only
                                    </p>
                                </div>
                            </div>

                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
                                <h5 className="font-semibold text-blue-800 mb-2">File Requirements:</h5>
                                <ul className="text-sm text-blue-700 space-y-1">
                                    <li>• Marking bands: Excel (.xlsx) or ZIP of Excel files from panel markers</li>
                                    <li>• Supervisor marks: Single Excel (.xlsx) file with supervisor marks</li>
                                    <li>• Templates are generated in exact Excel format matching the marking form</li>
                                </ul>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <h4 className="text-xl font-semibold text-uon-green">Generate Conflict Report</h4>
                            
                            <div className="bg-red-50 border border-red-200 rounded-lg p-6">
                                <div className="flex items-start">
                                    <AlertTriangle className="w-6 h-6 text-red-500 mr-3 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <h5 className="font-semibold text-red-800 text-lg mb-2">Conflict Detection Analysis</h5>
                                        <p className="text-sm text-red-600">
                                            This will analyse both files and identify projects where panel members' marking bands 
                                            significantly differ from supervisors' raw marks, indicating potential marking conflicts.
                                            The system will check if supervisor marks fall within the expected bucket ranges.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-gray-50 rounded-lg p-4">
                                <h6 className="font-semibold text-gray-700 mb-3">File Status:</h6>
                                <div className="space-y-2">
                                    <div className={`flex items-center justify-between p-2 rounded ${markingBandsFile ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                        <span>Marking Bands:</span>
                                        <span className="font-medium">
                                            {markingBandsFile ? markingBandsFile.name : 'No file selected'}
                                        </span>
                                    </div>
                                    <div className={`flex items-center justify-between p-2 rounded ${supervisorMarksFile ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                        <span>Supervisor Marks:</span>
                                        <span className="font-medium">
                                            {supervisorMarksFile ? supervisorMarksFile.name : 'No file selected'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={handleDetectConflicts}
                                disabled={processing || !markingBandsFile || !supervisorMarksFile}
                                className="w-full px-6 py-4 bg-red-600 text-white font-semibold rounded-lg shadow-md hover:bg-red-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center text-lg"
                            >
                                {processing ? (
                                    <>
                                        <AlertTriangle className="w-5 h-5 mr-2 animate-pulse" />
                                        Analysing Conflicts...
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-5 h-5 mr-2" />
                                        Generate & Download Conflict Report
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const DataManagementPage = ({ dbStatus, onDataChange, globalYear, isYearEditable }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [isSearching, setIsSearching] = useState(false);

    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);

    const [staffData, setStaffData] = useState([]);
    const [studentData, setStudentData] = useState([]);
    const [projectData, setProjectData] = useState([]);
    const [computerData, setComputerData] = useState([]);
    const [supervisors, setSupervisors] = useState([]);
    const [unassignedData, setUnassignedData] = useState({ unassigned_students: [], unassigned_projects: [] });
    
    const [selectedTable, setSelectedTable] = useState('supervisors');
    const [loading, setLoading] = useState(false);
    const { showToast } = useToast(); 
    
    const isBrandNewYear = studentData.length === 0 && projectData.length === 0;
    const effectivelyEditable = isYearEditable || isBrandNewYear;

    const [isEditingStaff, setIsEditingStaff] = useState(false);
    const [currentStaffToEdit, setCurrentStaffToEdit] = useState(null);
    const [isEditingStudent, setIsEditingStudent] = useState(false);
    const [currentStudentToEdit, setCurrentStudentToEdit] = useState(null);
    const [isEditingProject, setIsEditingProject] = useState(false);
    const [currentProjectToEdit, setCurrentProjectToEdit] = useState(null);
    const [isEditingComputer, setIsEditingComputer] = useState(false);
    const [currentComputerToEdit, setCurrentComputerToEdit] = useState(null);
    
    const [newSupervisor, setNewSupervisor] = useState({ name: '', surname: '', email: '', short_name: '' });
    const [newPanelMarker, setNewPanelMarker] = useState({ name: '', surname: '', email: '', short_name: '' });
    const [newStudent, setNewStudent] = useState({ student_id: '', name: '', surname: '', email: '', project_course: '' });
    const [newProject, setNewProject] = useState({ title: '', course: '', supervisor_id: '', academic_year: globalYear });
    const [newComputer, setNewComputer] = useState({ name: '' });
    const [pairingSelection, setPairingSelection] = useState({ student_id: '', project_id: '' });

    useEffect(() => {
        setCurrentPage(1);
        setNewProject(prev => ({ ...prev, academic_year: globalYear }));
    }, [selectedTable, globalYear]);

    const fetchData = async (table) => {
        const endpointMap = {
            supervisors: 'staff',
            panel_markers: 'staff',
            staff: 'staff',
            student: 'student',
            project: 'project',
            computer: 'computer'
        };
        
        const stateMap = {
            staff: setStaffData,
            student: setStudentData,
            project: setProjectData,
            computer: setComputerData
        };

        const endpoint = endpointMap[table];
        const setData = stateMap[endpoint];
        if (!endpoint || !setData) return;

        setLoading(true);
        try {
            let url = `${API_BASE_URL}/data/${endpoint}`;
            if (endpoint === 'staff' || endpoint === 'computer') {
                url += `?active_only=${effectivelyEditable}`;
            } else if (endpoint === 'student' || endpoint === 'project') {
                url += `?year=${globalYear}`;
            }

            const response = await axios.get(url);
            setData(response.data.data);
        } catch (error) {
            console.error(`Error fetching ${endpoint}:`, error);
            showToast(`Failed to load ${endpoint} data.`, 'error');
            setData([]);
        } finally {
            setLoading(false);
        }
    };

    const refreshCurrentTableData = async () => {
        if (selectedTable === 'pairing') {
            await fetchUnassignedData();
        } else {
            await fetchData(selectedTable);
        }
    };

    const fetchSupervisors = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/data/supervisors`);
            setSupervisors(response.data.data);
        } catch (error) {
            console.error("Error fetching supervisors:", error);
        }
    };
    
    const fetchUnassignedData = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/data/unassigned_data?year=${globalYear}`);
            setUnassignedData({
                unassigned_students: response.data.unassigned_students || [],
                unassigned_projects: response.data.unassigned_projects || [],
            });
        } catch (error) {
            console.error("Error fetching unassigned data:", error);
        }
    };

    useEffect(() => {
        const loadInitialData = async () => {
            await fetchData('project');
            await Promise.all([
                fetchSupervisors(),
                fetchUnassignedData(),
                fetchData(selectedTable)
            ]);
        };
        loadInitialData();
    }, [selectedTable, globalYear]);

    const searchData = (data, searchTerm) => {
        if (!searchTerm.trim()) return data;
        const term = searchTerm.toLowerCase().trim();
        return data.filter(item => {
            return Object.values(item).some(value => {
                if (typeof value === 'string') return value.toLowerCase().includes(term);
                return String(value).toLowerCase().includes(term);
            });
        });
    };

    const getFilteredData = () => {
        let data = [];
        
        switch (selectedTable) {
            case 'supervisors':
                data = staffData.filter(staff => staff.is_supervisor);
                break;
            case 'panel_markers':
                data = staffData.filter(staff => staff.is_panel_marker);
                break;
            case 'student':
                data = globalYear !== 'all' ? studentData.filter(s => s.academic_year === globalYear) : studentData;
                break;
            case 'project':
                data = globalYear !== 'all' ? projectData.filter(p => p.academic_year === globalYear) : projectData;
                break;
            case 'computer':
                data = computerData;
                break;
            default:
                break;
        }
        
        if (isSearching && searchTerm.trim()) {
            data = searchData(data, searchTerm);
        }
        
        return data;
    };

    const filteredData = getFilteredData();
    const totalItems = filteredData.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
    const paginatedData = filteredData.slice(startIndex, endIndex);

    const goToPage = (page) => setCurrentPage(Math.max(1, Math.min(page, totalPages)));
    const nextPage = () => { if (currentPage < totalPages) setCurrentPage(currentPage + 1); };
    const prevPage = () => { if (currentPage > 1) setCurrentPage(currentPage - 1); };

    const getPageNumbers = () => {
        const pages = [];
        const maxVisiblePages = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
        if (endPage - startPage + 1 < maxVisiblePages) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }
        for (let i = startPage; i <= endPage; i++) pages.push(i);
        return pages;
    };
    
    const handleSaveGeneric = async (endpoint, data, resetData, successMessage) => {
        showToast('Saving...', 'info');
        try {
            const response = await axios.post(`${API_BASE_URL}/data/${endpoint}`, data);
            showToast(response.data.message || successMessage, 'success');
            resetData(); 
            
            await new Promise(resolve => setTimeout(resolve, 100)); 
            await Promise.all([ fetchData('staff'), fetchSupervisors(), fetchUnassignedData(), fetchData(endpoint) ]);
        } catch (error) {
            const msg = error.response?.data?.message || 'Error: Could not save record.';
            showToast(msg, 'error');
        }
    };

    const handleSaveSupervisor = (e) => {
        e.preventDefault();
        handleSaveGeneric('staff', { ...newSupervisor, is_supervisor: true, is_panel_marker: false }, () => setNewSupervisor({ name: '', surname: '', email: '', short_name: '' }), 'Supervisor saved successfully!');
    };

    const handleSavePanelMarker = (e) => {
        e.preventDefault();
        handleSaveGeneric('staff', { ...newPanelMarker, is_supervisor: false, is_panel_marker: true }, () => setNewPanelMarker({ name: '', surname: '', email: '', short_name: '' }), 'Panel Marker saved successfully!');
    };

    const handleSaveStudent = (e) => {
        e.preventDefault();
        handleSaveGeneric('student', { ...newStudent, academic_year: globalYear }, () => setNewStudent({ student_id: '', name: '', surname: '', email: '', project_course: '' }), 'Student saved successfully!');
    };

    const handleSaveProject = (e) => {
        e.preventDefault();
        handleSaveGeneric('project', newProject, () => setNewProject({ title: '', course: '', supervisor_id: '', academic_year: globalYear }), 'Project saved successfully!');
    };

    const handleSaveComputer = (e) => {
        e.preventDefault();
        handleSaveGeneric('computer', newComputer, () => setNewComputer({ name: '' }), 'Computer saved successfully!');
    };

    const handleSupervisorChange = (e) => setNewSupervisor(prev => ({ ...prev, [e.target.name]: e.target.value }));
    const handlePanelMarkerChange = (e) => setNewPanelMarker(prev => ({ ...prev, [e.target.name]: e.target.value }));
    const handleStudentChange = (e) => setNewStudent(prev => ({ ...prev, [e.target.name]: e.target.value }));
    const handleProjectChange = (e) => setNewProject(prev => ({ ...prev, [e.target.name]: e.target.name === 'supervisor_id' && e.target.value ? parseInt(e.target.value, 10) : e.target.value }));
    const handleComputerChange = (e) => setNewComputer(prev => ({ ...prev, [e.target.name]: e.target.value }));

    const handleUpdateGeneric = async (endpoint, data) => {
        try {
            const response = await axios.put(`${API_BASE_URL}/data/${endpoint}/${data.id}`, data);
            showToast(response.data.message || `${endpoint} updated successfully!`, 'success');
            await Promise.all([ fetchData('staff'), fetchSupervisors(), fetchUnassignedData(), fetchData(endpoint) ]);
            return true; 
        } catch (error) {
            showToast(error.response?.data?.message || `Error updating ${endpoint}.`, 'error');
            return false;
        }
    };
    
    const handleEditClick = (table, data) => {
        if (table === 'supervisors' || table === 'panel_markers') { setCurrentStaffToEdit(data); setIsEditingStaff(true); }
        else if (table === 'student') { setCurrentStudentToEdit(data); setIsEditingStudent(true); }
        else if (table === 'project') { setCurrentProjectToEdit(data); setIsEditingProject(true); }
        else if (table === 'computer') { setCurrentComputerToEdit(data); setIsEditingComputer(true); }
    };

    const handleDeleteClick = async (table, id) => {
        if (window.confirm(`Are you sure you want to delete/archive this ${table} record (ID: ${id})?`)) {
            let endpoint = table === 'supervisors' || table === 'panel_markers' ? 'staff' : table;
            
            showToast('Processing...', 'info');
            try {
                const response = await axios.delete(`${API_BASE_URL}/data/${endpoint}/${id}?year=${globalYear}`);
                showToast(response.data.message, 'success');
                await Promise.all([ fetchData('staff'), fetchSupervisors(), fetchUnassignedData(), fetchData(endpoint) ]);
            } catch (error) {
                showToast(error.response?.data?.message || `Cannot delete/archive record.`, 'error', 8000);
            }
        }
    };

    const handlePairingChange = (e) => setPairingSelection(prev => ({ ...prev, [e.target.name]: parseInt(e.target.value, 10) }));

    const handlePerformPairing = async (e) => {
        e.preventDefault();
        try {
            const response = await axios.patch(`${API_BASE_URL}/data/student/${pairingSelection.student_id}`, { project_id: pairingSelection.project_id });
            showToast(response.data.message || 'Pairing completed successfully!', 'success');
            await Promise.all([ fetchUnassignedData(), fetchData('student'), fetchData('project') ]);
            setPairingSelection({ student_id: '', project_id: '' });
        } catch (error) {
            showToast(error.response?.data?.message || 'Error: Could not complete pairing.', 'error');
        }
    };

    const getColumns = () => {
        const tableColumns = {
            supervisors: ['name', 'surname', 'email', 'short_name'],
            panel_markers: ['name', 'surname', 'email', 'short_name'],
            student: ['student_id', 'name', 'surname', 'email', 'project_course', 'project_title'],
            project: ['title', 'course', 'academic_year', 'supervisor_short_name', 'student_name'],
            computer: ['name']
        };
        return tableColumns[selectedTable] || [];
    };

    const columns = getColumns();
    
    const PaginationControls = () => {
        if (totalItems === 0) return null;
        const pageNumbers = getPageNumbers();
        return (
            <div className="flex flex-col sm:flex-row items-center justify-between space-y-4 sm:space-y-0 mt-6 pt-4 border-t border-gray-200">
                <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-700">Show:</span>
                    <select value={itemsPerPage} onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }} className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-indigo-500 focus:border-indigo-500">
                        {[5, 10, 15, 20, 25, 30].map(size => <option key={size} value={size}>{size} per page</option>)}
                    </select>
                </div>
                <div className="text-sm text-gray-700">Showing {startIndex + 1}-{endIndex} of {totalItems} records</div>
                <div className="flex items-center space-x-1">
                    <button onClick={prevPage} disabled={currentPage === 1} className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed">Previous</button>
                    {pageNumbers.map(page => (
                        <button key={page} onClick={() => goToPage(page)} className={`px-3 py-1 text-sm border rounded ${currentPage === page ? 'bg-uon-blue text-white border-uon-blue' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}>{page}</button>
                    ))}
                    <button onClick={nextPage} disabled={currentPage === totalPages} className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed">Next</button>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-8 p-6">
            <div className="flex justify-between items-center border-b pb-2">
                <h2 className="text-3xl font-extrabold text-gray-900">Data Management & Editor</h2>
                {!effectivelyEditable && (
                    <div className="bg-red-100 text-red-800 px-4 py-2 rounded-lg font-bold flex items-center shadow-sm">
                        <Lock className="w-5 h-5 mr-2" /> Read-Only mode active for {globalYear}
                    </div>
                )}
            </div>
            {effectivelyEditable && isYearEditable && (
                <BulkUploadSection 
                    globalYear={globalYear}
                    onUploadSuccess={async () => {
                        await Promise.all([ fetchData('staff'), fetchSupervisors(), fetchUnassignedData() ]);
                        await refreshCurrentTableData();
                        if (onDataChange) onDataChange();
                    }} 
                />
                
            )}

            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-200">
                <h3 className="text-xl font-semibold text-gray-800 mb-4 border-b pb-2">Master Data Viewer and Editor</h3>
                
                <div className="flex flex-wrap space-x-3 mb-6">
                    {['supervisors', 'panel_markers', 'student', 'project', 'computer'].map(table => (
                        <button
                            key={table}
                            onClick={() => setSelectedTable(table)}
                            className={`px-5 py-2 rounded-full text-sm font-medium transition duration-150 ease-in-out mt-2 ${
                                selectedTable === table ? 'bg-uon-blue text-white shadow-lg' : 'bg-gray-200 text-uon-blue hover:bg-uon-light-blue hover:text-white'
                            }`}
                        >
                            {table === 'panel_markers' ? 'Panel Markers' : table.charAt(0).toUpperCase() + table.slice(1)}
                        </button>
                    ))}
                    
                    {effectivelyEditable && (
                        <button
                            onClick={() => setSelectedTable('pairing')}
                            className={`px-5 py-2 rounded-full text-sm font-medium transition duration-150 ease-in-out mt-2 ${
                                selectedTable === 'pairing' ? 'bg-uon-blue text-white shadow-lg' : 'bg-gray-200 text-uon-blue hover:bg-uon-light-blue hover:text-white'
                            }`}
                        >
                            Project/Student Pairing
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center space-x-4 mb-6">
                    {selectedTable !== 'pairing' && (
                        <div className="flex items-center space-x-2 mt-2">
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder={`Search ${selectedTable}...`}
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 w-64"
                                    onKeyPress={(e) => { if (e.key === 'Enter') setIsSearching(true); }}
                                />
                            </div>
                            <button onClick={() => setIsSearching(true)} className="px-4 py-2 bg-uon-blue text-white rounded-lg text-sm hover:bg-uon-navy transition duration-150">Search</button>
                            {isSearching && (
                                <button onClick={() => { setSearchTerm(''); setIsSearching(false); }} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 transition duration-150">Clear Search</button>
                            )}
                        </div>
                    )}
                </div>

                {selectedTable === 'pairing' ? (
                    <div className="mt-8 p-6 bg-white rounded-xl shadow-lg border border-gray-200">
                        <h3 className="text-xl font-semibold text-gray-800 mb-4 border-b pb-2 flex items-center">Project/Student Pairing</h3>
                        <form onSubmit={handlePerformPairing} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Select Unassigned Student</label>
                                    <select name="student_id" value={pairingSelection.student_id || ''} onChange={handlePairingChange} className="w-full px-3 py-2 border border-gray-300 rounded-lg" required>
                                        <option value="" disabled>-- Choose Student --</option>
                                        {(unassignedData.unassigned_students || []).map(s => <option key={s.id} value={s.id}>{s.display_name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Select Unassigned Project</label>
                                    <select name="project_id" value={pairingSelection.project_id || ''} onChange={handlePairingChange} className="w-full px-3 py-2 border border-gray-300 rounded-lg" required>
                                        <option value="" disabled>-- Choose Project --</option>
                                        {(unassignedData.unassigned_projects || []).map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="pt-4 flex justify-end">
                                <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg hover:bg-uon-light-green" disabled={!effectivelyEditable}>Perform Pairing</button>
                            </div>
                        </form>
                    </div>
                ) : (
                    <>
                        <div className="mt-5">
                            <h4 className="text-xl font-bold mb-3 text-gray-900">
                                Viewing: {selectedTable === 'panel_markers' ? 'Panel Markers' : selectedTable.charAt(0).toUpperCase() + selectedTable.slice(1)} Records 
                                {` • ${globalYear}`}
                                {isSearching && searchTerm && ` • Searching: "${searchTerm}"`}
                                {loading && ' (Loading...)'}
                            </h4>
                            
                            <div className="overflow-x-auto border border-gray-300 rounded-lg">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            {columns.map(key => (
                                                <th key={key} className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">{key.replace(/([A-Z])/g, ' $1').trim()}</th>
                                            ))}
                                            {effectivelyEditable && <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {paginatedData.length === 0 && !loading ? (
                                            <tr><td colSpan={columns.length + 1} className="px-6 py-4 text-center text-gray-500">No records found for {globalYear}.</td></tr>
                                        ) : (
                                            paginatedData.map((row, index) => (
                                                <tr key={index} className="hover:bg-indigo-50 transition duration-100">
                                                    {columns.map((key, idx) => (
                                                        <td key={idx} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{typeof row[key] === 'boolean' ? (row[key] ? 'Yes' : 'No') : String(row[key] || 'N/A')}</td>
                                                    ))}
                                                    {effectivelyEditable && (
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-3">
                                                            <button onClick={() => handleEditClick(selectedTable, row)} className="text-indigo-600 hover:text-indigo-900 font-semibold"><Edit className="w-4 h-4 inline-block mr-1" />Edit</button>
                                                            <button onClick={() => handleDeleteClick(selectedTable, row.id)} className="text-red-600 hover:text-red-900 font-semibold"><Trash2 className="w-4 h-4 inline-block mr-1" />Archive</button>
                                                        </td>
                                                    )}
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <PaginationControls />
                        </div>

                        {effectivelyEditable && (
                            <div className="mt-8 pt-4 border-t border-gray-200">
                                <h4 className="text-xl font-semibold text-gray-800 mb-4">
                                    Add New {selectedTable === 'panel_markers' ? 'Panel Marker' : selectedTable.charAt(0).toUpperCase() + selectedTable.slice(1)} Record (Manual)
                                </h4>
                                
                                {selectedTable === 'supervisors' && (
                                    <form onSubmit={handleSaveSupervisor} className="space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                            <input type="text" name="name" placeholder="Name" value={newSupervisor.name} onChange={handleSupervisorChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="surname" placeholder="Surname" value={newSupervisor.surname} onChange={handleSupervisorChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="email" name="email" placeholder="Email" value={newSupervisor.email} onChange={handleSupervisorChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="short_name" placeholder="Short Name" value={newSupervisor.short_name} onChange={handleSupervisorChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                        </div>
                                        <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg hover:bg-uon-light-green">Save Supervisor</button>
                                    </form>
                                )}
                                {selectedTable === 'panel_markers' && (
                                    <form onSubmit={handleSavePanelMarker} className="space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                            <input type="text" name="name" placeholder="Name" value={newPanelMarker.name} onChange={handlePanelMarkerChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="surname" placeholder="Surname" value={newPanelMarker.surname} onChange={handlePanelMarkerChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="email" name="email" placeholder="Email" value={newPanelMarker.email} onChange={handlePanelMarkerChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="short_name" placeholder="Short Name" value={newPanelMarker.short_name} onChange={handlePanelMarkerChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                        </div>
                                        <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg hover:bg-uon-light-green">Save Panel Marker</button>
                                    </form>
                                )}
                                {selectedTable === 'student' && (
                                    <form onSubmit={handleSaveStudent} className="space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                                            <input type="text" name="student_id" placeholder="Student ID" value={newStudent.student_id} onChange={handleStudentChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="name" placeholder="First Name" value={newStudent.name} onChange={handleStudentChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="surname" placeholder="Surname" value={newStudent.surname} onChange={handleStudentChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="email" name="email" placeholder="Email" value={newStudent.email} onChange={handleStudentChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="project_course" placeholder="Project Course" value={newStudent.project_course} onChange={handleStudentChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                        </div>
                                        <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg hover:bg-uon-light-green">Save Student</button>
                                    </form>
                                )}
                                {selectedTable === 'project' && (
                                    <form onSubmit={handleSaveProject} className="space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <input type="text" name="title" placeholder="Project Title" value={newProject.title} onChange={handleProjectChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <input type="text" name="course" placeholder="Course Code" value={newProject.course} onChange={handleProjectChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <select name="supervisor_id" value={newProject.supervisor_id} onChange={handleProjectChange} className="px-4 py-2 border border-gray-300 rounded-lg bg-white" required>
                                                <option value="" disabled>Select Supervisor</option>
                                                {supervisors.map(s => <option key={s.id} value={s.id}>{s.short_name} ({s.full_name})</option>)}
                                            </select>
                                        </div>
                                        <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg hover:bg-uon-light-green">Save Project</button>
                                    </form>
                                )}
                                {selectedTable === 'computer' && (
                                    <form onSubmit={handleSaveComputer} className="space-y-4">
                                        <div className="flex space-x-4 items-center">
                                            <input type="text" name="name" placeholder="Computer Name" value={newComputer.name} onChange={handleComputerChange} className="px-4 py-2 border border-gray-300 rounded-lg" required />
                                            <button type="submit" className="px-6 py-2 bg-uon-green text-white font-semibold rounded-lg hover:bg-uon-light-green">Save Computer</button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>

            {isEditingStaff && <EditStaffModal 
                currentData={currentStaffToEdit} 
                onClose={() => setIsEditingStaff(false)} 
                onSave={async (data) => {
                    if (await handleUpdateGeneric('staff', data)) setIsEditingStaff(false);
                }}
            />}
            {isEditingStudent && <EditStudentModal 
                currentData={currentStudentToEdit} 
                onClose={() => setIsEditingStudent(false)} 
                onSave={async (data) => {
                    if (await handleUpdateGeneric('student', data)) setIsEditingStudent(false);
                }}
            />}
            {isEditingProject && <EditProjectModal 
                currentData={currentProjectToEdit} 
                supervisors={supervisors}
                onClose={() => setIsEditingProject(false)} 
                onSave={async (data) => {
                    if (await handleUpdateGeneric('project', data)) setIsEditingProject(false);
                }}
            />}
            {isEditingComputer && <EditComputerModal
                currentData={currentComputerToEdit}
                onClose={() => setIsEditingComputer(false)}
                onSave={async (data) => {
                    if (await handleUpdateGeneric('computer', data)) setIsEditingComputer(false);
                }}
            />}
        </div>
    );
};

export {
    HomePage, MappingViewer, PanelAssignmentPage, DemoSchedulingPage, 
    FileProcessorPage, ConflictDetectorPage, DataManagementPage
};