require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');
const Department = require('../models/Department');
const { ROLES } = require('./constants');

const demoUsers = [
  { name: 'System Admin', email: 'admin@hms.com', password: 'Admin@123', role: ROLES.ADMIN },
  { name: 'Sanyam', email: 'doctor@hms.com', password: 'Doctor@123', role: ROLES.DOCTOR, gender: 'female' },
  { name: 'Nurse Vineet', email: 'nurse@hms.com', password: 'Nurse@123', role: ROLES.NURSE },
  { name: 'Reception Desk', email: 'reception@hms.com', password: 'Reception@123', role: ROLES.RECEPTIONIST },
  { name: 'Pharmacist Tushar', email: 'pharmacist@hms.com', password: 'Pharma@123', role: ROLES.PHARMACIST },
  { name: 'Lab Tech Pranjal', email: 'labtech@hms.com', password: 'LabTech@123', role: ROLES.LAB_TECHNICIAN },
  { name: 'Accountant Srinjoy', email: 'accountant@hms.com', password: 'Account@123', role: ROLES.ACCOUNTANT },
  { name: 'Patient Devansh', email: 'patient@hms.com', password: 'Patient@123', role: ROLES.PATIENT, gender: 'male' },
];

const ensureDemoUser = async (demoUser) => {
  const existingUser = await User.findOne({ email: demoUser.email });
  if (existingUser) {
    if (existingUser.role !== demoUser.role) {
      console.warn(`${demoUser.email}: already belongs to a different role; left unchanged`);
      return null;
    } else {
      console.log(`${demoUser.email}: already exists; left unchanged`);
    }
    return existingUser;
  }

  const user = await User.create(demoUser);
  console.log(`${demoUser.email}: created`);
  return user;
};

const ensureDoctorProfile = async (user) => {
  if (!user || user.role !== ROLES.DOCTOR) return;

  let doctor = await Doctor.findOne({ user: user._id });
  if (!doctor) {
    let department = await Department.findOne({ name: 'Cardiology' });
    if (!department) {
      department = await Department.create({
        name: 'Cardiology',
        description: 'Heart & cardiovascular care',
      });
    }

    doctor = await Doctor.create({
      user: user._id,
      department: department._id,
      specialization: 'Cardiologist',
      licenseNumber: 'LIC-1001',
      consultationFee: 10000,
      yearsOfExperience: 1,
      availability: [
        { day: 'monday', startTime: '09:00', endTime: '15:00' },
        { day: 'wednesday', startTime: '09:00', endTime: '15:00' },
        { day: 'friday', startTime: '09:00', endTime: '13:00' },
      ],
    });
    console.log('doctor profile: created');
  }

  if (!user.profileRef) {
    user.profileRef = doctor._id;
    await user.save();
  }
}

const ensurePatientProfile = async (user, doctorUser) => {
  if (!user || user.role !== ROLES.PATIENT) return;

  const existingPatient = await Patient.findOne({ user: user._id });
  if (existingPatient) {
    console.log('demo patient profile: already exists; left unchanged');
    return;
  }

  const doctor = doctorUser ? await Doctor.findOne({ user: doctorUser._id }) : null;
  const patient = await Patient.create({
    user: user._id,
    bloodGroup: 'O+',
    ...(doctor ? { assignedDoctor: doctor._id } : {}),
  });
  user.profileRef = patient._id;
  await user.save();
  console.log('demo patient profile: created');
}

const seedDemoAccounts = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required. Set it to the same Atlas database used by the deployed backend.');
  }

  const databaseUrl = new URL(process.env.MONGO_URI);
  if (!databaseUrl.hostname.endsWith('.mongodb.net')) {
    throw new Error('This command only runs against MongoDB Atlas; no data was changed.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to Atlas database "${mongoose.connection.name}". No collections will be cleared.`);

  const users = new Map();
  for (const demoUser of demoUsers) {
    users.set(demoUser.role, await ensureDemoUser(demoUser));
  }

  await ensureDoctorProfile(users.get(ROLES.DOCTOR));
  await ensurePatientProfile(users.get(ROLES.PATIENT), users.get(ROLES.DOCTOR));

  console.log('\nDemo account setup complete. Existing accounts and other records were preserved.');
};

seedDemoAccounts()
  .catch((error) => {
    console.error(`Demo account setup failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
