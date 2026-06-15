import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import { Menu, X, Calendar, Lock, Plus } from 'lucide-react';
import { ToastProvider, useToast } from './ToastContext';
import { 
    HomePage, MappingViewer, PanelAssignmentPage, DemoSchedulingPage, 
    FileProcessorPage, ConflictDetectorPage, DataManagementPage 
} from './Pages';

const API_BASE_URL = 'http://127.0.0.1:5000/api';

const calculateActiveYears = () => {
    const now = new Date();
    const currentYear = now.getFullYear();
    // Academic year starts in September (month 9)
    const startYear = now.getMonth() < 9 ? currentYear - 1 : currentYear;
    return [`${startYear}/${startYear + 1}`, `${startYear + 1}/${startYear + 2}`];
};

const activeYears = calculateActiveYears();

const App = () => {
    const [currentPage, setCurrentPage] = useState('Home');
    const [dbStatus, setDbStatus] = useState("Checking backend connection...");
    const { showToast } = useToast(); 
    const [dataStatus, setDataStatus] = useState({ ready: false, missing: [] });
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    const [globalYear, setGlobalYear] = useState(activeYears[0]);
    const [availableYears, setAvailableYears] = useState(activeYears); 
    const [dbYears, setDbYears] = useState([]); 
    
    const [showNewYearModal, setShowNewYearModal] = useState(false);
    const [newYearInput, setNewYearInput] = useState('');

    const checkDataStatus = useCallback(async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/system/status`);
            setDataStatus({
                ready: response.data.all_data_uploaded,
                missing: response.data.missing_datasets
            });
        } catch (error) {
            console.error("Failed to check data status:", error);
        }
    }, []);

    const refreshYearList = useCallback(async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/system/years`);
            const fetchedDbYears = response.data; 
            
            setDbYears(fetchedDbYears); 
            
            const combined = [...new Set([...activeYears, ...fetchedDbYears, globalYear])];
            setAvailableYears(combined.sort().reverse());
        } catch (error) {
            console.error("Could not fetch years:", error);
        }
    }, [globalYear]);

    useEffect(() => {
        refreshYearList();
    }, [refreshYearList]);

    // Editable if it's the current real-time year OR it hasn't been saved to the DB yet
    const isYearEditable = (year) => activeYears.includes(year) || !dbYears.includes(year);

    const handleCreateNewYear = (e) => {
        e.preventDefault();
        
        // regex to check for year format
        if (!/^\d{4}\/\d{4}$/.test(newYearInput)) {
            showToast('Format must be YYYY/YYYY (e.g., 2028/2029)', 'error');
            return;
        }
        
        const [y1, y2] = newYearInput.split('/').map(Number);
        if (y2 !== y1 + 1) {
            showToast('Second year must be exactly one higher than the first.', 'error');
            return;
        }

        if (!availableYears.includes(newYearInput)) {
            setAvailableYears(prev => [...new Set([...prev, newYearInput])].sort().reverse());
        }
        
        setGlobalYear(newYearInput);
        setShowNewYearModal(false);
        setNewYearInput('');
        showToast(`Switched to new academic year: ${newYearInput}. You can now add data.`, 'success');
    };

    // Backend health check 
    useEffect(() => {
        const fetchStatus = () => {
            axios.get('http://127.0.0.1:5000/')
                .then(() => setDbStatus("Connected"))
                .catch(() => {
                    setDbStatus("Connection Failed");
                    showToast('Backend connection failed', 'error');
                });
            checkDataStatus();
        };

        fetchStatus(); 
        const intervalId = setInterval(fetchStatus, 30000); 
        return () => clearInterval(intervalId); 
    }, [showToast, checkDataStatus]);

    const renderPage = () => {
        const sharedProps = { 
            globalYear, 
            isYearEditable: isYearEditable(globalYear) 
        };

        // Much cleaner than a massive switch statement
        const pages = {
            'Home': <HomePage />,
            'Data Management': <DataManagementPage dbStatus={dbStatus} onDataChange={checkDataStatus} {...sharedProps} />,
            'Mapping Viewer': <MappingViewer {...sharedProps} />,
            'Panel Assignment': <PanelAssignmentPage {...sharedProps} />,
            'Demo Scheduling': <DemoSchedulingPage {...sharedProps} />,
            'File Processor': <FileProcessorPage {...sharedProps} />,
            'Conflict Detector': <ConflictDetectorPage {...sharedProps} />
        };

        return pages[currentPage] || <HomePage />;
    };

    const navItems = [
        'Home', 'Data Management', 'Mapping Viewer', 'Panel Assignment', 
        'Demo Scheduling', 'File Processor', 'Conflict Detector'
    ];
    const restrictedItems = ['Mapping Viewer', 'Panel Assignment', 'Demo Scheduling', 'File Processor', 'Conflict Detector'];

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <nav className="bg-uon-navy shadow-xl sticky top-0 z-50 flex-shrink-0 relative">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        
                        <div className="flex items-center space-x-4">
                            <button
                                onClick={() => setIsMenuOpen(!isMenuOpen)}
                                className="p-2 rounded-md text-uon-light-blue hover:text-white hover:bg-uon-blue transition focus:outline-none flex items-center gap-2 border border-transparent hover:border-uon-light-blue"
                            >
                                {isMenuOpen ? <X className="w-6 h-6 text-white" /> : <Menu className="w-6 h-6 text-white" />}
                                <span className="hidden sm:block font-bold text-sm text-white">Menu</span>
                            </button>

                            <div className="hidden sm:flex items-center bg-uon-blue rounded-lg px-3 py-1.5 border border-blue-400/30">
                                <Calendar className="w-4 h-4 text-white mr-2" />
                                <select 
                                    value={globalYear} 
                                    onChange={(e) => {
                                        const selected = e.target.value;
                                        setGlobalYear(selected);
                                        if (!availableYears.includes(selected)) {
                                            setAvailableYears(prev => [...prev, selected].sort().reverse());
                                        }
                                    }}
                                    className="bg-transparent text-white font-bold text-sm outline-none cursor-pointer appearance-none pr-2"
                                >
                                    {availableYears.map(year => {
                                        const isNew = !dbYears.includes(year) && !activeYears.includes(year);
                                        const status = activeYears.includes(year) ? '(Active)' : (isNew ? '(New)' : '(Archived)');
                                        return (
                                            <option key={year} value={year} className="text-gray-900 bg-white">
                                                {year} {status}
                                            </option>
                                        );
                                    })}
                                </select>
                                
                                <button 
                                    onClick={() => setShowNewYearModal(true)}
                                    className="ml-2 pl-2 border-l border-blue-400/50 text-white hover:text-blue-200 transition flex items-center"
                                    title="Create New Academic Year"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center space-x-4 justify-end">
                            <span className="text-xl font-bold text-white tracking-wide truncate">
                                Dissertation Scheduler
                            </span>
                            <div className="hidden sm:block border-l border-uon-light-blue h-8"></div>
                            <div className="flex-shrink-0">
                                <img 
                                    src="/uon_logo.png" 
                                    alt="University of Nottingham" 
                                    className="h-8 w-auto"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {isMenuOpen && (
                    <div className="absolute left-0 top-16 w-64 bg-white shadow-2xl border-r border-b border-gray-200 rounded-br-xl overflow-hidden z-50 origin-top-left">
                        <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
                            
                            <div className="sm:hidden flex items-center justify-between bg-gray-50 rounded-md px-3 py-2 mb-2 border border-gray-200">
                                <div className="flex items-center text-gray-700 text-sm font-bold w-full">
                                    <Calendar className="w-4 h-4 mr-2 text-uon-blue flex-shrink-0" />
                                    <select
                                        value={globalYear}
                                        onChange={(e) => {
                                            const selected = e.target.value;
                                            setGlobalYear(selected);
                                            if (!availableYears.includes(selected)) {
                                                setAvailableYears(prev => [...prev, selected].sort().reverse());
                                            }
                                        }}
                                        className="bg-transparent outline-none cursor-pointer w-full"
                                    >
                                        {availableYears.map(year => {
                                            const isNew = !dbYears.includes(year) && !activeYears.includes(year);
                                            const status = activeYears.includes(year) ? '(Active)' : (isNew ? '(New)' : '(Archived)');
                                            return <option key={year} value={year}>{year} {status}</option>;
                                        })}
                                    </select>
                                </div>
                                <button onClick={() => setShowNewYearModal(true)} className="text-uon-blue hover:text-uon-navy ml-2">
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>

                            {navItems.map(item => {
                                const isRestricted = restrictedItems.includes(item);
                                const isLocked = isRestricted && !dataStatus.ready;

                                return (
                                    <button
                                        key={item}
                                        onClick={() => {
                                            if (isLocked) {
                                                showToast(`Locked: Please upload ${dataStatus.missing.join(', ')} in Data Management first.`, 'warning');
                                                return;
                                            }
                                            setCurrentPage(item);
                                            setIsMenuOpen(false);
                                        }}
                                        className={`w-full text-left px-3 py-3 rounded-md text-sm font-bold transition-colors flex items-center ${
                                            currentPage === item
                                                ? 'bg-uon-blue text-white'
                                                : isLocked 
                                                    ? 'text-gray-400 bg-gray-50 cursor-not-allowed'
                                                    : 'text-gray-700 hover:bg-gray-100 hover:text-uon-blue'
                                        }`}
                                    >
                                        {isLocked && <Lock className="w-4 h-4 mr-2" />}
                                        {item}
                                        {currentPage === item && <div className="ml-auto w-2 h-2 rounded-full bg-white"></div>}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </nav>

            <main className="flex-grow max-w-7xl mx-auto w-full py-8 sm:px-6 lg:px-8">
                <div className="bg-white p-0 rounded-lg shadow-lg border border-gray-200">
                    {renderPage()}
                </div>
            </main>

            <footer className="w-full text-center py-3 bg-uon-navy text-white text-sm shadow-inner flex-shrink-0">
                <p>Backend Status: <span className="font-bold">{dbStatus}</span> | Developed for COMP3003 Dissertation | University of Nottingham</p>
            </footer>

            {showNewYearModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm">
                        <h3 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2">Plan New Academic Year</h3>
                        <p className="text-sm text-gray-600 mb-4">
                            Enter a future or custom academic year to begin planning in edit mode.
                        </p>
                        <form onSubmit={handleCreateNewYear}>
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Academic Year</label>
                                <input 
                                    type="text" 
                                    value={newYearInput}
                                    onChange={(e) => setNewYearInput(e.target.value)}
                                    placeholder="e.g., 2028/2029"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-uon-blue focus:border-uon-blue"
                                    required
                                />
                            </div>
                            <div className="flex justify-end space-x-3">
                                <button 
                                    type="button" 
                                    onClick={() => {
                                        setShowNewYearModal(false);
                                        setNewYearInput('');
                                    }} 
                                    className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition"
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="px-4 py-2 bg-uon-blue text-white rounded-lg font-medium hover:bg-uon-navy transition">
                                    Create & Switch
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default function WrappedApp() {
  return (
    <ToastProvider>
      <App />
    </ToastProvider>
  );
}