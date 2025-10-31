


import React, { useState, useEffect, useCallback } from 'react';
import { Supervisor, Student, Role, AnyUser, Schedule, Course, StudentGroup, AttendanceRecord, RegistrationRequest } from '../types';
import { Dashboard, ManageCourses } from '../components/Dashboard';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { storageService } from '../services/storageService';
import { useNotification } from '../components/common/NotificationSystem';
import { TakeAttendance } from '../components/supervisor/TakeAttendance';


const ManageRegistrationRequests: React.FC = () => {
    const { addNotification } = useNotification();
    const [requests, setRequests] = useState<RegistrationRequest[]>([]);

    const loadRequests = useCallback(() => {
        const allRequests = storageService.get<RegistrationRequest[]>('registration_requests', []);
        setRequests(allRequests.filter(r => r.status === 'pending'));
    }, []);
    
    useEffect(() => {
        loadRequests();
        window.addEventListener('storage_updated', loadRequests);
        return () => {
            window.removeEventListener('storage_updated', loadRequests);
        };
    }, [loadRequests]);

    const handleApprove = async (request: RegistrationRequest) => {
        const password = Math.random().toString(36).slice(-8);
        const hashedPassword = await storageService.hash(password);
        
        const newStudent: Student = {
            id: request.studentId,
            name: request.name,
            role: Role.STUDENT,
            password: hashedPassword,
            hasFingerprint: false, // Default
        };

        const allUsers = storageService.get<AnyUser[]>('users', []);
        
        if (allUsers.some(u => u.id === newStudent.id)) {
            addNotification(`A user with ID ${newStudent.id} already exists. Rejecting this request.`, 'error');
            handleReject(request);
            return;
        }

        storageService.set('users', [...allUsers, newStudent]);

        const allRequests = storageService.get<RegistrationRequest[]>('registration_requests', []);
        const updatedRequests = allRequests.map(r => r.id === request.id ? { ...r, status: 'approved' } : r);
        storageService.set('registration_requests', updatedRequests);

        addNotification(`Student ${request.name} approved. Temp password: ${password}`, 'success');
    };

    const handleReject = (request: RegistrationRequest) => {
        const allRequests = storageService.get<RegistrationRequest[]>('registration_requests', []);
        const updatedRequests = allRequests.map(r => r.id === request.id ? { ...r, status: 'rejected' } : r);
        storageService.set('registration_requests', updatedRequests);
        
        addNotification(`Request for ${request.name} rejected.`, 'info');
    };

    return (
        <Card>
            <h3 className="text-lg font-bold mb-4">Pending Student Registration Requests</h3>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th scope="col" className="px-6 py-3">Student Name</th>
                            <th scope="col" className="px-6 py-3">Student ID</th>
                            <th scope="col" className="px-6 py-3">Request Date</th>
                            <th scope="col" className="px-6 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {requests.length > 0 ? requests.map(req => (
                            <tr key={req.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                <td className="px-6 py-4 font-medium text-white">{req.name}</td>
                                <td className="px-6 py-4">{req.studentId}</td>
                                <td className="px-6 py-4">{new Date(req.timestamp).toLocaleString()}</td>
                                <td className="px-6 py-4 flex gap-4 justify-end">
                                    <button onClick={() => handleApprove(req)} className="font-medium text-green-400 hover:underline">Approve</button>
                                    <button onClick={() => handleReject(req)} className="font-medium text-red-400 hover:underline">Reject</button>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={4} className="text-center py-8 text-gray-500">No pending registration requests.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};


const ManageStudents: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);

  const loadStudents = useCallback(() => {
    const allUsers = storageService.get<AnyUser[]>('users', []);
    setStudents(allUsers.filter(u => u.role === Role.STUDENT) as Student[]);
  }, []);

  useEffect(() => {
    loadStudents();
    window.addEventListener('storage_updated', loadStudents);
    return () => {
        window.removeEventListener('storage_updated', loadStudents);
    };
  }, [loadStudents]);

  return (
    <Card>
      <h3 className="text-lg font-bold mb-4">Manage Students</h3>
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <h4 className="font-semibold mb-2">Add New Student</h4>
           <div className="p-4 bg-gray-900/50 rounded-md border border-gray-700">
              <p className="text-gray-400 text-sm">Students now submit their own registration requests via the main login screen. You can approve or deny these requests in the 'Registration Requests' tab.</p>
           </div>
        </div>
        <div>
          <h4 className="font-semibold mb-2">Registered Students ({students.length})</h4>
          <ul className="h-64 overflow-y-auto bg-gray-900/50 p-2 rounded-md border border-gray-700">
            {students.map(s => <li key={s.id} className="text-gray-300 p-2 border-b border-gray-800 last:border-b-0">{s.name} ({s.id})</li>)}
          </ul>
        </div>
      </div>
    </Card>
  );
}

const ManageStudentFingerprints: React.FC = () => {
    const { addNotification } = useNotification();
    const [students, setStudents] = useState<Student[]>([]);
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

    const loadStudents = useCallback(() => {
        const allUsers = storageService.get<AnyUser[]>('users', []);
        const studentUsers = allUsers.filter(user => user.role === Role.STUDENT) as Student[];
        setStudents(studentUsers);
    }, []);

    useEffect(() => {
        loadStudents();
        window.addEventListener('storage_updated', loadStudents);
        return () => {
            window.removeEventListener('storage_updated', loadStudents);
        };
    }, [loadStudents]);


    const handleBulkUpdate = (enable: boolean) => {
        if (selectedStudentIds.length === 0) return;

        const allUsers = storageService.get<AnyUser[]>('users', []);
        
        const updatedUsers = allUsers.map(u => {
            if (u.role === Role.STUDENT && selectedStudentIds.includes(u.id)) {
                return { ...u, hasFingerprint: enable };
            }
            return u;
        });

        storageService.set('users', updatedUsers);
        
        addNotification(
            `${selectedStudentIds.length} student(s) updated. Fingerprint registration is now ${enable ? 'ENABLED' : 'DISABLED'}.`,
            'success'
        );
        
        setSelectedStudentIds([]);
    };
    
    const handleIndividualToggle = (studentId: string) => {
        const allUsers = storageService.get<AnyUser[]>('users', []);
        
        let studentName = '';
        let newStatus = false;

        const updatedUsers = allUsers.map(u => {
            if (u.id === studentId && u.role === Role.STUDENT) {
                studentName = u.name;
                newStatus = !(u as Student).hasFingerprint;
                return { ...u, hasFingerprint: newStatus };
            }
            return u;
        });

        storageService.set('users', updatedUsers);
        
        if (studentName) {
            addNotification(
                `Fingerprint for ${studentName} is now ${newStatus ? 'ENABLED' : 'DISABLED'}.`,
                'success'
            );
        }
    };

    const handleSelectStudent = (studentId: string) => {
        setSelectedStudentIds(prev =>
            prev.includes(studentId)
                ? prev.filter(id => id !== studentId)
                : [...prev, studentId]
        );
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedStudentIds(students.map(s => s.id));
        } else {
            setSelectedStudentIds([]);
        }
    };
    
    const isAllSelected = students.length > 0 && selectedStudentIds.length === students.length;
    const isIndeterminate = selectedStudentIds.length > 0 && selectedStudentIds.length < students.length;


    return (
        <Card>
            <h3 className="text-lg font-bold mb-4">Manage Student Fingerprint Registrations</h3>
            <p className="text-sm text-gray-400 mb-6">Enable or disable the ability for students to use fingerprint authentication for attendance.</p>
            
            {selectedStudentIds.length > 0 && (
                 <div className="flex items-center gap-4 p-4 mb-4 bg-gray-700/50 rounded-lg border border-gray-600">
                    <p className="text-sm font-medium text-gray-300">{selectedStudentIds.length} student(s) selected.</p>
                    <Button onClick={() => handleBulkUpdate(true)} variant="secondary" className="w-auto">Enable Selected</Button>
                    <Button onClick={() => handleBulkUpdate(false)} variant="secondary" className="w-auto">Disable Selected</Button>
                 </div>
            )}

            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th scope="col" className="p-4">
                                <div className="flex items-center">
                                    <input
                                        id="checkbox-all-students"
                                        type="checkbox"
                                        className="w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-600 ring-offset-gray-800 focus:ring-2"
                                        checked={isAllSelected}
                                        onChange={handleSelectAll}
                                        ref={el => { if (el) el.indeterminate = isIndeterminate; }}
                                    />
                                    <label htmlFor="checkbox-all-students" className="sr-only">checkbox</label>
                                </div>
                            </th>
                            <th scope="col" className="px-6 py-3">Student Name</th>
                            <th scope="col" className="px-6 py-3">Student ID</th>
                            <th scope="col" className="px-6 py-3">Fingerprint Status</th>
                            <th scope="col" className="px-6 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {students.length > 0 ? students.map(student => (
                            <tr key={student.id} className={`bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50 ${selectedStudentIds.includes(student.id) ? 'bg-blue-900/30' : ''}`}>
                                <td className="w-4 p-4">
                                    <div className="flex items-center">
                                        <input
                                            id={`checkbox-student-${student.id}`}
                                            type="checkbox"
                                            className="w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-600 ring-offset-gray-800 focus:ring-2"
                                            checked={selectedStudentIds.includes(student.id)}
                                            onChange={() => handleSelectStudent(student.id)}
                                        />
                                        <label htmlFor={`checkbox-student-${student.id}`} className="sr-only">checkbox</label>
                                    </div>
                                </td>
                                <td className="px-6 py-4 font-medium text-white">{student.name}</td>
                                <td className="px-6 py-4">{student.id}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${student.hasFingerprint ? 'bg-green-900 text-green-300' : 'bg-yellow-900 text-yellow-300'}`}>
                                        {student.hasFingerprint ? 'Enabled' : 'Disabled'}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <button
                                        onClick={() => handleIndividualToggle(student.id)}
                                        className={`font-medium ${student.hasFingerprint ? 'text-yellow-400 hover:text-yellow-300' : 'text-green-400 hover:text-green-300'} hover:underline`}
                                    >
                                        {student.hasFingerprint ? 'Disable' : 'Enable'}
                                    </button>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan={5} className="text-center py-8 text-gray-500">No students found. Add them in the 'Manage Students' tab.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};


const ViewAttendanceReports: React.FC<{ supervisorId: string }> = ({ supervisorId }) => {
    const [allMyAttendance, setAllMyAttendance] = useState<AttendanceRecord[]>([]);
    const [filteredAttendance, setFilteredAttendance] = useState<AttendanceRecord[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [groups, setGroups] = useState<StudentGroup[]>([]);
    const [schedules, setSchedules] = useState<Schedule[]>([]);

    const [filterDate, setFilterDate] = useState('');
    const [filterCourseId, setFilterCourseId] = useState('');
    const [filterGroupId, setFilterGroupId] = useState('');
    const [filterStudentId, setFilterStudentId] = useState('');
    
    const loadData = useCallback(() => {
        const allUsers = storageService.get<AnyUser[]>('users', []);
        setStudents(allUsers.filter(u => u.role === Role.STUDENT) as Student[]);

        const allCourses = storageService.get<Course[]>('courses', []);
        setCourses(allCourses);
        
        const allGroups = storageService.get<StudentGroup[]>('student_groups', []);
        setGroups(allGroups);

        const allSchedules = storageService.get<Schedule[]>('schedules', []);
        setSchedules(allSchedules);

        const mySchedules = allSchedules.filter(s => s.supervisorIds.includes(supervisorId));
        const myScheduleIds = mySchedules.map(s => s.id);

        const allAttendance = storageService.get<AttendanceRecord[]>('attendance', []);
        const myAttendance = allAttendance.filter(rec => myScheduleIds.includes(rec.scheduleId));
        setAllMyAttendance(myAttendance);
    }, [supervisorId]);

    useEffect(() => {
        loadData();
        window.addEventListener('storage_updated', loadData);
        return () => {
            window.removeEventListener('storage_updated', loadData);
        };
    }, [loadData]);
    
    useEffect(() => {
        let filtered = allMyAttendance;

        if (filterDate) {
            filtered = filtered.filter(rec => rec.date === filterDate);
        }

        if (filterCourseId) {
            const courseSchedules = schedules.filter(s => s.courseId === filterCourseId).map(s => s.id);
            filtered = filtered.filter(rec => courseSchedules.includes(rec.scheduleId));
        }

        if (filterGroupId) {
            const groupSchedules = schedules.filter(s => s.groupId === filterGroupId).map(s => s.id);
            filtered = filtered.filter(rec => groupSchedules.includes(rec.scheduleId));
        }
        
        if (filterStudentId) {
            filtered = filtered.filter(rec => rec.studentId.toLowerCase().includes(filterStudentId.toLowerCase()));
        }

        setFilteredAttendance(filtered);

    }, [filterDate, filterCourseId, filterGroupId, filterStudentId, allMyAttendance, schedules]);

    const handleClearFilters = () => {
        setFilterDate('');
        setFilterCourseId('');
        setFilterGroupId('');
        setFilterStudentId('');
    };

    const getStudentName = (studentId: string) => students.find(s => s.id === studentId)?.name || 'Unknown';
    
    const getScheduleDetails = (scheduleId: string) => {
        const schedule = schedules.find(s => s.id === scheduleId);
        if (!schedule) return { courseName: 'N/A', groupName: 'N/A' };
        const courseName = courses.find(c => c.id === schedule.courseId)?.name || 'N/A';
        const groupName = groups.find(g => g.id === schedule.groupId)?.name || 'N/A';
        return { courseName, groupName };
    };
    
    const mySchedules = schedules.filter(s => s.supervisorIds.includes(supervisorId));
    const relevantCourseIds = [...new Set(mySchedules.map(s => s.courseId))];
    const relevantGroupIds = [...new Set(mySchedules.map(s => s.groupId))];
    const filterCourses = courses.filter(c => relevantCourseIds.includes(c.id));
    const filterGroups = groups.filter(g => relevantGroupIds.includes(g.id));

    return (
        <Card>
            <h3 className="text-lg font-bold mb-4">View Attendance Reports</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6 p-4 bg-gray-700/50 rounded-lg">
                <Input type="date" label="Filter by Date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
                <Input type="text" label="Filter by Student ID" value={filterStudentId} onChange={e => setFilterStudentId(e.target.value)} placeholder="Enter student ID" />
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Filter by Course</label>
                    <select value={filterCourseId} onChange={e => setFilterCourseId(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="">All Courses</option>
                        {filterCourses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                 <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Filter by Group</label>
                    <select value={filterGroupId} onChange={e => setFilterGroupId(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="">All Groups</option>
                        {filterGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                </div>
                <div className="flex items-end">
                    <Button variant="secondary" onClick={handleClearFilters}>Clear Filters</Button>
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-400">
                    <thead className="text-xs text-gray-300 uppercase bg-gray-700">
                        <tr>
                            <th scope="col" className="px-6 py-3">Student Name</th>
                            <th scope="col" className="px-6 py-3">Student ID</th>
                            <th scope="col" className="px-6 py-3">Course</th>
                            <th scope="col" className="px-6 py-3">Group</th>
                            <th scope="col" className="px-6 py-3">Date & Time</th>
                            <th scope="col" className="px-6 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredAttendance.length > 0 ? filteredAttendance.map(rec => {
                            const { courseName, groupName } = getScheduleDetails(rec.scheduleId);
                            return (
                                <tr key={rec.id} className="bg-gray-800 border-b border-gray-700 hover:bg-gray-600/50">
                                    <td className="px-6 py-4 font-medium text-white">{getStudentName(rec.studentId)}</td>
                                    <td className="px-6 py-4">{rec.studentId}</td>
                                    <td className="px-6 py-4">{courseName}</td>
                                    <td className="px-6 py-4">{groupName}</td>
                                    <td className="px-6 py-4">{new Date(`${rec.date}T${rec.time}`).toLocaleString()}</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${rec.status === 'Present' ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                                            {rec.status}
                                        </span>
                                    </td>
                                </tr>
                            )
                        }) : (
                            <tr>
                                <td colSpan={6} className="text-center py-8 text-gray-500">No records found for the selected filters.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};

const TABS = ['Take Attendance', 'Registration Requests', 'Manage Students', 'Student Fingerprints', 'Manage Courses', 'View Reports'];

export const SupervisorDashboard: React.FC<{ user: Supervisor }> = ({ user }) => {
  const [activeTab, setActiveTab] = useState(TABS[0]);

  return (
    <Dashboard user={user}>
      <div className="mb-6 border-b border-gray-700">
        <nav className="-mb-px flex space-x-6 overflow-x-auto">
          {TABS.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-300 hover:border-gray-500'
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>
      
      <div>
        {activeTab === 'Take Attendance' && <TakeAttendance supervisorId={user.id} />}
        {activeTab === 'Registration Requests' && <ManageRegistrationRequests />}
        {activeTab === 'Manage Students' && <ManageStudents />}
        {activeTab === 'Student Fingerprints' && <ManageStudentFingerprints />}
        {activeTab === 'Manage Courses' && <ManageCourses />}
        {activeTab === 'View Reports' && <ViewAttendanceReports supervisorId={user.id} />}
      </div>
    </Dashboard>
  );
};