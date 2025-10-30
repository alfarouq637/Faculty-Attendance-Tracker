export enum Role {
  ADMIN = 'General Supervisor',
  SUPERVISOR = 'Regular Supervisor',
  PROFESSOR = 'Professor',
  STUDENT = 'Student'
}

export interface User {
  id: string;
  name: string;
  role: Role;
}

export interface Admin extends User {
  role: Role.ADMIN;
  password?: string;
  location?: {
    lat: number;
    lon: number;
    timestamp: number;
  };
}

export interface Supervisor extends User {
  role: Role.SUPERVISOR;
  collegeId: string;
  password?: string;
}

export interface Professor extends User {
  role: Role.PROFESSOR;
  email: string;
  password?: string;
}

export interface Student extends User {
  role: Role.STUDENT;
  password?: string;
  hasFingerprint?: boolean;
}

export type AnyUser = Admin | Supervisor | Professor | Student;

export interface Course {
  id: string;
  name: string;
  professorId: string;
}

export interface StudentGroup {
  id: string;
  name: string;
  studentIds: string[];
}

export interface Schedule {
  id: string;
  courseId: string;
  groupId: string;
  day: string; // e.g., 'Monday'
  startTime: string; // e.g., '10:00'
  endTime: string; // e.g., '12:00'
  supervisorIds: string[];
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  scheduleId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm:ss
  status: 'Present' | 'Absent';
}

export interface LoginAttempt {
  id: string;
  userId: string;
  timestamp: string; // ISO string
  status: 'Success' | 'Failure';
}

export interface RegistrationRequest {
  id: string;
  name: string;
  studentId: string;
  status: 'pending' | 'approved' | 'rejected';
  timestamp: string; // ISO string
}