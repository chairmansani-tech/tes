import React, { useState, useEffect } from 'react';
import { 
  Users, Calendar, DollarSign, LogOut, MapPin, Camera, 
  CheckCircle, XCircle, Plus, Trash2, Edit, Save, Map, Image as ImageIcon, Clock, AlertCircle, FileText, Check, X, Settings, Eye, EyeOff, Loader2
} from 'lucide-react';

// --- INTEGRASI FIREBASE CLOUD DATABASE ---
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, onSnapshot, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';

// Inisialisasi Firebase sesuai standar lingkungan Artifact
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// Helper untuk Path Database Wajib (Aturan Ketat Publik Data)
const getCollectionPath = (colName) => collection(db, 'artifacts', appId, 'public', 'data', colName);
const getDocPath = (colName, docId) => doc(db, 'artifacts', appId, 'public', 'data', colName, docId);


// --- Komponen Utama Aplikasi ---
export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [isDbLoading, setIsDbLoading] = useState(true);

  // --- State Utama (Terhubung dengan Firebase) ---
  const [currentUser, setCurrentUser] = useState(null);
  const [adminData, setAdminData] = useState({ username: 'admin', password: 'admin' });
  const [appLogo, setAppLogo] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);

  // Notifikasi Global
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  // 1. Setup Autentikasi Firebase (Wajib untuk Firestore)
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Firebase Auth Error:", error);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
    });
    return () => unsubscribe();
  }, []);

  // 2. Sinkronisasi Data Realtime dari Cloud Firestore
  useEffect(() => {
    if (!fbUser) return;

    // Listeners untuk Koleksi Karyawan
    const unsubEmployees = onSnapshot(getCollectionPath('employees'), 
      (snapshot) => setEmployees(snapshot.docs.map(d => ({ id: d.id, ...d.data() }))),
      (err) => console.error("Error fetching employees:", err)
    );

    // Listeners untuk Koleksi Absensi
    const unsubRecords = onSnapshot(getCollectionPath('attendanceRecords'), 
      (snapshot) => {
        // Sortir di memory (aturan larangan orderBy)
        const sorted = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => new Date(b.date) - new Date(a.date));
        setAttendanceRecords(sorted);
      },
      (err) => console.error("Error fetching records:", err)
    );

    // Listeners untuk Koleksi Izin
    const unsubLeaves = onSnapshot(getCollectionPath('leaveRequests'), 
      (snapshot) => {
        const sorted = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => new Date(b.date) - new Date(a.date));
        setLeaveRequests(sorted);
      },
      (err) => console.error("Error fetching leaves:", err)
    );

    // Listeners untuk Pengaturan Admin & Logo
    const unsubAdmin = onSnapshot(getCollectionPath('adminSettings'), 
      (snapshot) => {
        snapshot.docs.forEach(d => {
          if (d.id === 'credentials') setAdminData(d.data());
          if (d.id === 'branding') setAppLogo(d.data().logo);
        });
        setIsDbLoading(false);
      },
      (err) => {
        console.error("Error fetching admin settings:", err);
        setIsDbLoading(false);
      }
    );

    return () => {
      unsubEmployees();
      unsubRecords();
      unsubLeaves();
      unsubAdmin();
    };
  }, [fbUser]);


  // --- Fungsi Login & Logout ---
  const handleLogin = (username, password) => {
    if (username === adminData.username && password === adminData.password) {
      setCurrentUser({ role: 'admin', name: 'Administrator', username: adminData.username, password: adminData.password, id: 'admin_id' });
      showToast('Selamat datang, Admin!');
      return null;
    } 
    
    const emp = employees.find(e => e.username === username && e.password === password);
    if (emp) {
      setCurrentUser({ role: 'employee', ...emp });
      showToast(`Selamat datang, ${emp.name}!`);
      return null;
    } 
    
    return 'Username atau password salah!';
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  // Layar Loading Awal
  if (isDbLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
        <h2 className="text-xl font-bold text-gray-700">Menghubungkan ke Cloud...</h2>
        <p className="text-sm text-gray-500 mt-2">Sinkronisasi Sani Production</p>
      </div>
    );
  }

  // --- Routing Sederhana ---
  if (!currentUser) {
    return <LoginScreen onLogin={handleLogin} appLogo={appLogo} employeesCount={employees.length} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Navbar Global */}
      <nav className="bg-blue-600 text-white p-4 shadow-md flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center space-x-2">
          {appLogo ? (
            <img src={appLogo} alt="Logo" className="h-8 w-auto object-contain bg-white rounded p-0.5" />
          ) : (
            <Calendar className="w-6 h-6" />
          )}
          <h1 className="text-xl font-bold hidden sm:block">Aplikasi Absensi Sani Production</h1>
        </div>
        <div className="flex items-center space-x-4">
          <span className="font-medium text-sm sm:text-base">{currentUser.name} ({currentUser.role === 'admin' ? 'Owner' : 'Karyawan'})</span>
          <button onClick={handleLogout} className="flex items-center space-x-1 bg-blue-700 hover:bg-blue-800 px-3 py-1.5 rounded-lg transition">
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </nav>

      {/* Area Konten Utama */}
      <main className="flex-1 p-4 md:p-8">
        {currentUser.role === 'admin' ? (
          <AdminDashboard 
            adminData={adminData}
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            employees={employees} 
            records={attendanceRecords}
            leaveRequests={leaveRequests}
            showToast={showToast}
            appLogo={appLogo}
          />
        ) : (
          <EmployeeDashboard 
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            employees={employees}
            records={attendanceRecords}
            leaveRequests={leaveRequests}
            showToast={showToast}
          />
        )}
      </main>

      {/* Komponen Toast Notifikasi */}
      {toast.show && (
        <div className={`fixed bottom-4 right-4 px-6 py-3 rounded-lg shadow-lg text-white flex items-center space-x-2 animate-bounce z-50 ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 1. KOMPONEN LOGIN
// ==========================================
function LoginScreen({ onLogin, appLogo, employeesCount }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const errMsg = onLogin(username, password);
    if (errMsg) setError(errMsg);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md relative overflow-hidden">
        {/* Dekorasi Awan (Indikator Cloud Aktif) */}
        <div className="absolute -top-6 -right-6 text-blue-100 opacity-50">
           <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 19c2.481 0 4.5-2.019 4.5-4.5 0-2.285-1.706-4.17-3.921-4.464C17.567 6.447 14.502 4 10.989 4 7.218 4 4.148 7.025 4.004 10.771 1.761 11.196 0 13.149 0 15.5 0 18.068 2.002 20 4.5 20h13z"></path></svg>
        </div>

        <div className="flex justify-center mb-6 relative z-10">
          {appLogo ? (
            <img src={appLogo} alt="Logo Sistem" className="max-h-40 w-full object-contain drop-shadow-sm" />
          ) : (
            <div className="bg-blue-100 p-4 rounded-full text-blue-600">
              <Users className="w-12 h-12" />
            </div>
          )}
        </div>
        <h2 className="text-2xl font-bold text-center text-gray-800 mb-2 relative z-10">
          Login Sistem <br /> Absensi Sani Production
        </h2>
        <p className="text-center text-sm font-medium text-green-600 bg-green-50 rounded-full py-1 mb-6 relative z-10 flex items-center justify-center">
          <CheckCircle className="w-4 h-4 mr-1" /> Terhubung ke Cloud
        </p>
        
        {error && <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm text-center font-medium animate-pulse relative z-10">{error}</div>}
        
        <form onSubmit={submit} className="space-y-5 relative z-10">
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Username</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
              placeholder="Masukkan username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-2">Password</label>
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"} 
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 pr-12"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button 
                type="button" 
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 transition"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-md transition duration-200 text-lg mt-2 active:scale-95">
            Masuk
          </button>
        </form>
        
        <div className="mt-8 text-sm text-gray-500 bg-blue-50 border border-blue-100 p-4 rounded-xl relative z-10 flex flex-col items-center justify-center text-center">
          <div className="flex items-center mb-1">
            <AlertCircle className="w-5 h-5 mr-2 text-blue-600 shrink-0"/>
            <p className="font-semibold text-blue-800">Info Akses Akun silakan hubungi Owner</p>
          </div>
          {employeesCount === 0 && <p className="text-xs text-red-500 mt-2 font-medium italic">Data karyawan kosong. Login pakai admin/admin untuk tes.</p>}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. DASHBOARD KARYAWAN
// ==========================================
function EmployeeDashboard({ currentUser, setCurrentUser, employees, records, leaveRequests, showToast }) {
  const [activeTab, setActiveTab] = useState('absensi'); 
  
  // --- State Absensi ---
  const [status, setStatus] = useState('Hadir');
  const [photo, setPhoto] = useState(null);
  const [location, setLocation] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- State Pengajuan Izin ---
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveType, setLeaveType] = useState('Sakit');
  const [leaveReason, setLeaveReason] = useState('');

  // --- State Pengaturan Akun ---
  const [editUsername, setEditUsername] = useState(currentUser.username);
  const [editPassword, setEditPassword] = useState(currentUser.password);
  const [confirmPassword, setConfirmPassword] = useState(currentUser.password);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Ambil lokasi GPS
  const getLocation = () => {
    setIsLocating(true);
    setLocError('');
    if (!navigator.geolocation) {
      setLocError('GPS tidak didukung di browser ini.');
      setIsLocating(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setIsLocating(false);
      },
      (err) => {
        setLocError('Gagal mendapatkan lokasi. Pastikan izin GPS aktif.');
        setIsLocating(false);
      }
    );
  };

  // Handle upload/kamera foto dengan KOMPRESI OTOMATIS
  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 600;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
        } else {
          if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressedPhoto = canvas.toDataURL('image/jpeg', 0.6); // Kompres kualitas 60%
        setPhoto(compressedPhoto);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Submit Absen ke CLOUD
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!photo) return showToast('Harap lampirkan foto/bukti keterangan!', 'error');
    if (!location) return showToast('Lokasi GPS wajib diisi untuk semua keterangan!', 'error');

    setIsSubmitting(true);
    let isLate = false;
    if (status === 'Hadir') {
      const now = new Date();
      const day = now.getDay();
      const hours = now.getHours();
      const minutes = now.getMinutes();

      let targetBuka = currentUser.jamBuka || '07:00';
      if (day === 0) targetBuka = currentUser.jamBukaMinggu || '09:00';

      const [bukaJam, bukaMenit] = targetBuka.split(':').map(Number);
      if (hours > bukaJam || (hours === bukaJam && minutes > bukaMenit)) {
        isLate = true;
      }
    }

    const newRecord = {
      employeeId: currentUser.id,
      employeeName: currentUser.name,
      date: new Date().toISOString(),
      status,
      isLate,
      photo,
      location
    };

    try {
      await addDoc(getCollectionPath('attendanceRecords'), newRecord);
      showToast('Absensi berhasil disimpan ke Cloud!');
      setStatus('Hadir');
      setPhoto(null);
      setLocation(null);
    } catch (error) {
      showToast('Gagal menyimpan absensi, periksa koneksi internet.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Pengajuan Izin ke CLOUD
  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    if (!leaveDate || !leaveReason) return showToast('Harap lengkapi semua form!', 'error');

    setIsSubmitting(true);
    const newReq = {
      employeeId: currentUser.id,
      employeeName: currentUser.name,
      date: leaveDate,
      type: leaveType,
      reason: leaveReason,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };
    
    try {
      await addDoc(getCollectionPath('leaveRequests'), newReq);
      showToast('Pengajuan berhasil dikirim ke Cloud.');
      setLeaveDate('');
      setLeaveReason('');
    } catch (error) {
      showToast('Gagal mengirim pengajuan.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Batalkan pengajuan izin di CLOUD
  const handleCancelLeave = async (id) => {
    try {
      await deleteDoc(getDocPath('leaveRequests', id));
      showToast('Pengajuan berhasil dibatalkan.');
    } catch(err) {
      showToast('Gagal membatalkan pengajuan.', 'error');
    }
  };

  // Submit Update Profil ke CLOUD
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (editPassword !== confirmPassword) {
      return showToast('Password dan Konfirmasi Password tidak cocok!', 'error');
    }

    const isDuplicate = employees.some(emp => emp.username === editUsername && emp.id !== currentUser.id);
    if (isDuplicate) {
      return showToast('Username sudah digunakan pengguna lain!', 'error');
    }

    try {
      await updateDoc(getDocPath('employees', currentUser.id), {
        username: editUsername,
        password: editPassword
      });
      setCurrentUser({ ...currentUser, username: editUsername, password: editPassword });
      showToast('Profil akun berhasil diperbarui di Cloud!');
    } catch(err) {
      showToast('Gagal memperbarui profil.', 'error');
    }
  };

  // Riwayat Data Pribadi
  const myRecords = records.filter(r => r.employeeId === currentUser.id);
  const myLeaveRequests = leaveRequests.filter(r => r.employeeId === currentUser.id);

  // Kalkulasi Statistik
  const formatRupiah = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  
  const myRecordsThisMonth = myRecords.filter(r => {
    const d = new Date(r.date);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  const hadirCount = myRecordsThisMonth.filter(r => r.status === 'Hadir').length;
  const telatCount = myRecordsThisMonth.filter(r => r.status === 'Hadir' && r.isLate).length;
  const totalGajiKotor = hadirCount * currentUser.dailyWage;
  const totalDenda = telatCount * (currentUser.dendaTelat || 0);
  
  const persentaseTepat = hadirCount > 0 ? Math.round(((hadirCount - telatCount) / hadirCount) * 100) : 0;

  // Cek Hari Libur & Status Izin Hari Ini
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayName = days[new Date().getDay()];
  const isDayOff = currentUser.hariLibur === todayName;

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayStr = `${y}-${m}-${d}`;

  const myApprovedLeaves = myLeaveRequests.filter(r => r.status === 'Approved' && r.date === todayStr);
  const isSakitApproved = myApprovedLeaves.some(r => r.type === 'Sakit');
  const isIzinApproved = myApprovedLeaves.some(r => r.type === 'Izin');

  const formatDateLocal = (dateStr) => {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return new Date(dateStr).toLocaleDateString('id-ID');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-green-100 text-green-800 p-3 rounded-lg flex items-center shadow-sm font-medium text-sm">
        <CheckCircle className="w-5 h-5 mr-2 shrink-0"/> Koneksi Cloud Aktif. Data tersimpan secara permanen.
      </div>

      {/* Statistik Karyawan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-4 transition hover:shadow-md">
          <div className="bg-green-100 p-3 rounded-full text-green-600"><DollarSign className="w-6 h-6"/></div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Gaji Terkumpul</p>
            <h3 className="text-xl font-bold text-gray-800">{formatRupiah(totalGajiKotor)}</h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-4 transition hover:shadow-md">
          <div className="bg-red-100 p-3 rounded-full text-red-600"><AlertCircle className="w-6 h-6"/></div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Akumulasi Denda</p>
            <h3 className="text-xl font-bold text-red-600">- {formatRupiah(totalDenda)}</h3>
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-4 transition hover:shadow-md">
          <div className="bg-blue-100 p-3 rounded-full text-blue-600"><CheckCircle className="w-6 h-6"/></div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Kehadiran Tepat</p>
            <h3 className="text-xl font-bold text-gray-800">{hadirCount > 0 ? `${persentaseTepat}%` : '0%'}</h3>
          </div>
        </div>
      </div>

      {/* Info Jam Operasional Dinamis */}
      <div className="bg-blue-50 border border-blue-200 text-blue-800 p-5 rounded-2xl flex items-start space-x-3 shadow-sm">
        <Clock className="w-6 h-6 mt-0.5 flex-shrink-0" />
        <div className="w-full">
          <p className="font-bold text-lg mb-2 border-b border-blue-200 pb-1">Informasi Jadwal Karyawan:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-y-1 text-sm">
            <p><span className="font-semibold">Jabatan:</span> {currentUser.jabatan || 'Staff'}</p>
            <p><span className="font-semibold">Jadwal Libur:</span> Setiap Hari {currentUser.hariLibur || 'Minggu'}</p>
            <p><span className="font-semibold">Senin - Sabtu:</span> {currentUser.jamBuka || '07:00'} - {currentUser.jamTutup || '18:00'} WIB</p>
            <p><span className="font-semibold">Minggu:</span> {currentUser.jamBukaMinggu || '09:00'} - {currentUser.jamTutupMinggu || '18:00'} WIB</p>
            <p className="md:col-span-2 mt-1"><span className="font-semibold text-red-600">Denda Telat:</span> <span className="font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded">{formatRupiah(currentUser.dendaTelat || 0)} / telat</span></p>
          </div>
          <p className="text-xs mt-3 font-medium italic text-red-600 bg-red-50 p-2 rounded-lg">*Absen "Hadir" melebihi jam masuk otomatis tercatat sebagai Terlambat dan memotong gaji akhir.</p>
        </div>
      </div>

      {/* Navigasi Sub-Menu */}
      <div className="flex space-x-2 border-b-2 border-gray-200 pb-px overflow-x-auto no-scrollbar">
        <button onClick={() => setActiveTab('absensi')} className={`px-5 py-3 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'absensi' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border border-b-0'}`}>
          Absensi Harian
        </button>
        <button onClick={() => setActiveTab('pengajuan')} className={`px-5 py-3 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'pengajuan' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border border-b-0'}`}>
          Pengajuan Izin / Sakit
        </button>
        <button onClick={() => setActiveTab('pengaturan')} className={`px-5 py-3 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === 'pengaturan' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border border-b-0'}`}>
          Pengaturan Akun
        </button>
      </div>

      {/* --- TAB: ABSENSI HARIAN --- */}
      {activeTab === 'absensi' && (
        <div className="space-y-6 animate-fadeIn">
          {isDayOff ? (
            <div className="bg-purple-50 border border-purple-200 p-10 rounded-2xl text-center shadow-sm">
              <div className="bg-purple-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                <Calendar className="w-10 h-10 text-purple-600" />
              </div>
              <h2 className="text-2xl font-bold text-purple-800 mb-2">Hari ini adalah hari libur kamu</h2>
              <p className="text-purple-600 font-medium">Selamat beristirahat! Tidak perlu mengisi form absensi hari ini.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
              <h2 className="text-xl font-bold text-gray-800 mb-6 border-b pb-2">Form Absensi Hari Ini</h2>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-gray-700 font-semibold mb-3">Keterangan Absensi</label>
                  <div className="flex flex-wrap gap-3">
                    {['Hadir', 'Sakit', 'Izin'].map((opt) => {
                      let isDisabled = false;
                      if (opt === 'Sakit' && !isSakitApproved) isDisabled = true;
                      if (opt === 'Izin' && !isIzinApproved) isDisabled = true;

                      return (
                        <label key={opt} className={`flex-1 min-w-[100px] border-2 rounded-xl p-4 text-center font-bold transition-all ${
                          isDisabled ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed opacity-70' : 
                          status === opt ? 'bg-blue-50 border-blue-500 text-blue-700 cursor-pointer shadow-md scale-[1.02]' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer hover:border-blue-300'
                        }`}>
                          <input type="radio" name="status" value={opt} disabled={isDisabled} checked={status === opt} onChange={(e) => setStatus(e.target.value)} className="hidden" />
                          {opt}
                          {isDisabled && <span className="block text-[10px] text-red-500 mt-2 bg-red-50 py-0.5 rounded font-medium">Butuh Persetujuan Admin</span>}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-gray-50 p-5 rounded-xl border border-gray-200">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-3 space-y-2 sm:space-y-0">
                    <label className="text-gray-800 font-bold flex items-center"><MapPin className="w-5 h-5 mr-2 text-blue-600"/> Lokasi GPS (Wajib)</label>
                    <button type="button" onClick={getLocation} disabled={isLocating} className="text-sm bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg hover:bg-blue-700 transition shadow-sm w-full sm:w-auto flex justify-center items-center">
                      {isLocating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin"/>Mencari Lokasi...</> : 'Perbarui Lokasi'}
                    </button>
                  </div>
                  {location ? (
                    <div className="bg-green-100 border border-green-200 p-3 rounded-lg flex items-center">
                      <CheckCircle className="w-5 h-5 mr-2 text-green-600 shrink-0"/> 
                      <p className="text-sm font-medium text-green-800 break-all">Koordinat Tersimpan: {location.lat.toFixed(6)}, {location.lng.toFixed(6)}</p>
                    </div>
                  ) : (
                    <p className="text-sm font-medium text-red-500 flex items-center bg-red-50 p-3 rounded-lg border border-red-100"><AlertCircle className="w-4 h-4 mr-2"/> {locError || 'Lokasi belum didapatkan. Silakan klik tombol Perbarui Lokasi.'}</p>
                  )}
                </div>

                <div>
                  <label className="block text-gray-800 font-bold mb-3 flex items-center"><Camera className="w-5 h-5 mr-2 text-blue-600"/> Foto Bukti Keterangan (Wajib)</label>
                  <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:bg-gray-50 hover:border-blue-400 transition-colors cursor-pointer relative group bg-gray-50/50">
                    <input type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                    {photo ? (
                      <div className="relative inline-block">
                        <img src={photo} alt="Preview" className="mx-auto max-h-60 rounded-lg shadow-md border" />
                        <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center rounded-lg transition-opacity">
                          <span className="text-white font-semibold flex items-center"><Camera className="w-5 h-5 mr-2"/> Ganti Foto</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-gray-500 py-8">
                        <div className="bg-blue-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-blue-200 transition">
                          <Camera className="w-8 h-8 text-blue-600" />
                        </div>
                        <p className="font-semibold text-gray-700 text-lg">Ambil Foto Selfie / Bukti</p>
                        <p className="text-sm text-gray-500 mt-1">Sistem akan memampatkan (kompres) foto otomatis untuk Cloud</p>
                      </div>
                    )}
                  </div>
                </div>

                <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold py-4 rounded-xl shadow-lg transition-all text-lg flex justify-center items-center active:scale-[0.98]">
                  {isSubmitting ? <Loader2 className="w-6 h-6 mr-2 animate-spin" /> : <CheckCircle className="w-6 h-6 mr-2" />}
                  {isSubmitting ? 'Menyimpan ke Cloud...' : 'Kirim Absensi Sekarang'}
                </button>
              </form>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2 flex items-center">
              <Calendar className="w-5 h-5 mr-2 text-blue-600" /> Riwayat Absensi Cloud Anda
            </h2>
            {myRecords.length === 0 ? (
              <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <p className="text-gray-500 font-medium">Belum ada riwayat absensi yang tercatat.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 text-gray-700">
                      <th className="p-4 border-b font-semibold">Tanggal & Waktu</th>
                      <th className="p-4 border-b font-semibold">Status</th>
                      <th className="p-4 border-b font-semibold text-center">Bukti Foto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myRecords.map(record => (
                      <tr key={record.id} className="border-b hover:bg-gray-50 transition">
                        <td className="p-4 text-sm font-medium text-gray-700">{new Date(record.date).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })}</td>
                        <td className="p-4">
                          <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider ${
                            record.status === 'Hadir' ? 'bg-green-100 text-green-800 border border-green-200' :
                            record.status === 'Sakit' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' : 
                            record.status === 'Izin' ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'bg-purple-100 text-purple-800 border border-purple-200'
                          }`}>
                            {record.status}
                          </span>
                          {record.status === 'Hadir' && record.isLate && (
                            <span className="ml-2 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-red-100 text-red-800 border border-red-200 inline-block mt-1 sm:mt-0">
                              Telat
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-center">
                          {record.photo ? (
                            <button onClick={() => window.open(record.photo)} className="text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 p-2 rounded-lg transition" title="Lihat Foto">
                              <ImageIcon className="w-5 h-5 mx-auto" />
                            </button>
                          ) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- TAB: PENGAJUAN IZIN --- */}
      {activeTab === 'pengajuan' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-gray-800 mb-6 border-b pb-2 flex items-center">
              <FileText className="w-5 h-5 mr-2 text-blue-600" /> Form Pengajuan Izin / Sakit
            </h2>
            <form onSubmit={handleLeaveSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-gray-700 font-semibold mb-2">Untuk Tanggal Berapa?</label>
                  <input type="date" required value={leaveDate} onChange={e => setLeaveDate(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50" />
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold mb-2">Jenis Keterangan</label>
                  <select value={leaveType} onChange={e => setLeaveType(e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50">
                    <option value="Sakit">Sakit</option>
                    <option value="Izin">Izin</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Alasan Detail</label>
                <textarea required value={leaveReason} onChange={e => setLeaveReason(e.target.value)} placeholder="Tuliskan alasan izin atau sakit secara jelas agar mudah disetujui Admin..." className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50" rows="4"></textarea>
              </div>
              <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold py-4 rounded-xl shadow-md transition-all text-lg flex items-center justify-center active:scale-[0.98]">
                {isSubmitting ? <Loader2 className="w-6 h-6 mr-2 animate-spin"/> : null}
                Kirim Pengajuan
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2">Riwayat Pengajuan Cloud</h2>
            {myLeaveRequests.length === 0 ? (
              <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <p className="text-gray-500 font-medium">Belum ada data pengajuan yang dibuat.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 text-gray-700">
                      <th className="p-4 border-b font-semibold">Tanggal Izin</th>
                      <th className="p-4 border-b font-semibold">Jenis</th>
                      <th className="p-4 border-b font-semibold">Alasan</th>
                      <th className="p-4 border-b font-semibold text-center">Status</th>
                      <th className="p-4 border-b font-semibold text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myLeaveRequests.map(req => (
                      <tr key={req.id} className="border-b hover:bg-gray-50 transition">
                        <td className="p-4 text-sm font-bold text-gray-800">{formatDateLocal(req.date)}</td>
                        <td className="p-4">
                          <span className={`px-3 py-1 rounded-lg text-xs font-bold uppercase ${req.type === 'Sakit' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' : 'bg-blue-100 text-blue-800 border border-blue-200'}`}>{req.type}</span>
                        </td>
                        <td className="p-4 text-sm text-gray-600 max-w-[250px] truncate" title={req.reason}>{req.reason}</td>
                        <td className="p-4 text-center">
                          <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide inline-block ${req.status === 'Approved' ? 'bg-green-100 text-green-800 border border-green-200' : req.status === 'Rejected' ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-gray-200 text-gray-700 border border-gray-300'}`}>
                            {req.status === 'Approved' ? 'Disetujui' : req.status === 'Rejected' ? 'Ditolak' : 'Menunggu'}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          {req.status === 'Pending' ? (
                            <button onClick={() => handleCancelLeave(req.id)} className="text-red-600 hover:text-white hover:bg-red-500 bg-red-50 p-2 rounded-lg transition" title="Batalkan Pengajuan">
                              <Trash2 className="w-5 h-5 mx-auto" />
                            </button>
                          ) : (
                            <span className="text-gray-400 text-xs">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- TAB: PENGATURAN AKUN --- */}
      {activeTab === 'pengaturan' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-gray-800 mb-6 border-b pb-2 flex items-center">
              <Settings className="w-5 h-5 mr-2 text-blue-600" /> Ganti Username & Password
            </h2>
            <form onSubmit={handleUpdateProfile} className="space-y-5 max-w-md">
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Username Baru</label>
                <input 
                  type="text" 
                  required 
                  value={editUsername} 
                  onChange={e => setEditUsername(e.target.value)} 
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50" 
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Password Baru</label>
                <div className="relative">
                  <input 
                    type={showEditPassword ? "text" : "password"} 
                    required 
                    value={editPassword} 
                    onChange={e => setEditPassword(e.target.value)} 
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 pr-12" 
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowEditPassword(!showEditPassword)} 
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                  >
                    {showEditPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">Konfirmasi Password Baru</label>
                <div className="relative">
                  <input 
                    type={showConfirmPassword ? "text" : "password"} 
                    required 
                    value={confirmPassword} 
                    onChange={e => setConfirmPassword(e.target.value)} 
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 pr-12" 
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)} 
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-md transition-all text-lg mt-6 flex justify-center items-center active:scale-[0.98]">
                <Save className="w-6 h-6 mr-2" /> Simpan Perubahan Akun
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 3. DASHBOARD ADMIN
// ==========================================
function AdminDashboard({ adminData, currentUser, setCurrentUser, employees, records, leaveRequests, showToast, appLogo }) {
  const [activeTab, setActiveTab] = useState('karyawan');
  const pendingCount = leaveRequests.filter(r => r.status === 'Pending').length;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-green-100 text-green-800 p-3 rounded-lg flex items-center shadow-sm font-medium text-sm mb-4 border border-green-200">
        <CheckCircle className="w-5 h-5 mr-2 shrink-0 text-green-600"/> Dashboard Admin tersinkronisasi langsung dengan Cloud Firebase. Semua data permanen.
      </div>

      {/* Navigasi Tab */}
      <div className="flex space-x-2 mb-6 overflow-x-auto pb-2 no-scrollbar">
        <button onClick={() => setActiveTab('karyawan')} className={`flex items-center space-x-2 px-5 py-3 rounded-xl font-bold transition whitespace-nowrap ${activeTab === 'karyawan' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border'}`}>
          <Users className="w-5 h-5" /> <span>Kelola Karyawan</span>
        </button>
        <button onClick={() => setActiveTab('absensi')} className={`flex items-center space-x-2 px-5 py-3 rounded-xl font-bold transition whitespace-nowrap ${activeTab === 'absensi' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border'}`}>
          <Calendar className="w-5 h-5" /> <span>Laporan Absensi</span>
        </button>
        <button onClick={() => setActiveTab('gaji')} className={`flex items-center space-x-2 px-5 py-3 rounded-xl font-bold transition whitespace-nowrap ${activeTab === 'gaji' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border'}`}>
          <DollarSign className="w-5 h-5" /> <span>Akumulasi Gaji</span>
        </button>
        <button onClick={() => setActiveTab('persetujuan')} className={`flex items-center space-x-2 px-5 py-3 rounded-xl font-bold transition whitespace-nowrap ${activeTab === 'persetujuan' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border'}`}>
          <FileText className="w-5 h-5" /> <span>Persetujuan Izin</span>
          {pendingCount > 0 && <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full ml-1 animate-pulse">{pendingCount}</span>}
        </button>
        <button onClick={() => setActiveTab('pengaturan')} className={`flex items-center space-x-2 px-5 py-3 rounded-xl font-bold transition whitespace-nowrap ${activeTab === 'pengaturan' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border'}`}>
          <Settings className="w-5 h-5" /> <span>Pengaturan Sistem</span>
        </button>
      </div>

      {/* Konten Tab */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 animate-fadeIn">
        {activeTab === 'karyawan' && <TabKelolaKaryawan employees={employees} showToast={showToast} />}
        {activeTab === 'absensi' && <TabLaporanAbsensi records={records} />}
        {activeTab === 'gaji' && <TabAkumulasiGaji employees={employees} records={records} />}
        {activeTab === 'persetujuan' && <TabPersetujuanIzin leaveRequests={leaveRequests} showToast={showToast} />}
        {activeTab === 'pengaturan' && <TabPengaturanAdmin adminData={adminData} currentUser={currentUser} setCurrentUser={setCurrentUser} showToast={showToast} appLogo={appLogo} />}
      </div>
    </div>
  );
}

// --- Sub-Komponen Admin: Kelola Karyawan (CLOUD) ---
function TabKelolaKaryawan({ employees, showToast }) {
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const [formData, setFormData] = useState({ 
    username: '', password: '', name: '', dailyWage: '', 
    jabatan: 'Staff', hariLibur: 'Minggu', 
    jamBuka: '07:00', jamTutup: '18:00',
    jamBukaMinggu: '09:00', jamTutupMinggu: '18:00',
    dendaTelat: '' 
  });

  const resetForm = () => {
    setFormData({ 
      username: '', password: '', name: '', dailyWage: '', 
      jabatan: 'Staff', hariLibur: 'Minggu', 
      jamBuka: '07:00', jamTutup: '18:00',
      jamBukaMinggu: '09:00', jamTutupMinggu: '18:00',
      dendaTelat: '' 
    });
    setEditId(null);
    setShowForm(false);
    setShowPassword(false);
  };

  const handleEdit = (emp) => {
    setFormData({ 
      ...emp, 
      dailyWage: emp.dailyWage.toString(),
      dendaTelat: emp.dendaTelat ? emp.dendaTelat.toString() : '0',
      jabatan: emp.jabatan || 'Staff',
      hariLibur: emp.hariLibur || 'Minggu',
      jamBuka: emp.jamBuka || '07:00',
      jamTutup: emp.jamTutup || '18:00',
      jamBukaMinggu: emp.jamBukaMinggu || '09:00',
      jamTutupMinggu: emp.jamTutupMinggu || '18:00'
    });
    setEditId(emp.id);
    setShowForm(true);
  };

  const executeDelete = async () => {
    try {
      await deleteDoc(getDocPath('employees', deleteConfirmId));
      showToast('Karyawan berhasil dihapus dari Cloud', 'success');
    } catch(err) {
      showToast('Gagal menghapus karyawan', 'error');
    } finally {
      setDeleteConfirmId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const wage = parseInt(formData.dailyWage) || 0;
    const denda = parseInt(formData.dendaTelat) || 0;
    
    try {
      if (editId) {
        await updateDoc(getDocPath('employees', editId), { ...formData, dailyWage: wage, dendaTelat: denda });
        showToast('Data karyawan berhasil diupdate di Cloud!');
      } else {
        if (employees.some(emp => emp.username === formData.username)) {
          setIsSubmitting(false);
          return showToast('Username sudah dipakai!', 'error');
        }
        await addDoc(getCollectionPath('employees'), { ...formData, dailyWage: wage, dendaTelat: denda });
        showToast('Karyawan baru berhasil ditambahkan ke Cloud!');
      }
      resetForm();
    } catch(err) {
      showToast('Terjadi kesalahan koneksi Cloud.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatRupiah = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);

  return (
    <div>
      {/* Modal Konfirmasi Hapus */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-fadeIn">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-center text-gray-800 mb-2">Hapus Karyawan?</h3>
            <p className="text-center text-gray-600 mb-6">Tindakan ini permanen. Karyawan akan dihapus dari Cloud Database.</p>
            <div className="flex space-x-3">
              <button onClick={() => setDeleteConfirmId(null)} className="flex-1 py-3 border border-gray-300 rounded-xl font-bold text-gray-700 hover:bg-gray-50 transition">Batal</button>
              <button onClick={executeDelete} className="flex-1 py-3 bg-red-600 hover:bg-red-700 rounded-xl font-bold text-white transition">Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 space-y-4 sm:space-y-0">
        <h2 className="text-xl font-bold text-gray-800 border-l-4 border-blue-600 pl-3">Daftar Karyawan Aktif</h2>
        <button onClick={() => { resetForm(); setShowForm(true); }} className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-xl font-bold flex items-center shadow-md transition w-full sm:w-auto justify-center">
          <Plus className="w-5 h-5 mr-2" /> <span>Tambah Karyawan</span>
        </button>
      </div>

      {showForm && (
        <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 mb-8 shadow-inner animate-fadeIn">
          <h3 className="text-lg font-bold mb-5 text-blue-900 border-b border-blue-200 pb-2 flex items-center">
            {editId ? <Edit className="w-5 h-5 mr-2"/> : <Plus className="w-5 h-5 mr-2"/>} {editId ? 'Edit Data Karyawan' : 'Registrasi Karyawan Baru'}
          </h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div><label className="text-sm font-bold text-gray-700">Nama Lengkap</label><input type="text" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full mt-1.5 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white" /></div>
            <div><label className="text-sm font-bold text-gray-700">Username Login</label><input type="text" required value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} disabled={!!editId} className={`w-full mt-1.5 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 ${editId ? 'bg-gray-200 cursor-not-allowed text-gray-500' : 'bg-white'}`} /></div>
            <div>
              <label className="text-sm font-bold text-gray-700">Password</label>
              <div className="relative mt-1.5">
                <input 
                  type={showPassword ? "text" : "password"} 
                  required 
                  value={formData.password} 
                  onChange={e => setFormData({...formData, password: e.target.value})} 
                  className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 pr-12 bg-white" 
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)} 
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <div><label className="text-sm font-bold text-gray-700">Jabatan</label><input type="text" required value={formData.jabatan} onChange={e => setFormData({...formData, jabatan: e.target.value})} className="w-full mt-1.5 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white" /></div>
            <div><label className="text-sm font-bold text-gray-700">Gaji Harian (Rp)</label><input type="number" required value={formData.dailyWage} onChange={e => setFormData({...formData, dailyWage: e.target.value})} className="w-full mt-1.5 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white" /></div>
            <div><label className="text-sm font-bold text-gray-700">Denda Telat (Rp)</label><input type="number" required value={formData.dendaTelat} onChange={e => setFormData({...formData, dendaTelat: e.target.value})} className="w-full mt-1.5 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white" /></div>
            <div>
              <label className="text-sm font-bold text-gray-700">Hari Libur Tetap</label>
              <select value={formData.hariLibur} onChange={e => setFormData({...formData, hariLibur: e.target.value})} className="w-full mt-1.5 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 bg-white">
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map(h => <option key={h} value={h}>{h}</option>)}
              </select>
            </div>
            <div className="hidden md:block"></div>
            
            <div className="bg-white p-4 rounded-xl border border-gray-200">
              <h4 className="text-sm font-bold text-gray-800 mb-3 border-b pb-1">Jam Kerja (Senin - Sabtu)</h4>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs font-semibold text-gray-600">Jam Masuk</label><input type="time" required value={formData.jamBuka} onChange={e => setFormData({...formData, jamBuka: e.target.value})} className="w-full mt-1 px-3 py-2 border rounded-lg bg-gray-50" /></div>
                <div><label className="text-xs font-semibold text-gray-600">Jam Pulang</label><input type="time" required value={formData.jamTutup} onChange={e => setFormData({...formData, jamTutup: e.target.value})} className="w-full mt-1 px-3 py-2 border rounded-lg bg-gray-50" /></div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-200">
              <h4 className="text-sm font-bold text-gray-800 mb-3 border-b pb-1 text-red-600">Jam Kerja (Khusus Minggu)</h4>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs font-semibold text-gray-600">Jam Masuk</label><input type="time" required value={formData.jamBukaMinggu} onChange={e => setFormData({...formData, jamBukaMinggu: e.target.value})} className="w-full mt-1 px-3 py-2 border rounded-lg bg-gray-50" /></div>
                <div><label className="text-xs font-semibold text-gray-600">Jam Pulang</label><input type="time" required value={formData.jamTutupMinggu} onChange={e => setFormData({...formData, jamTutupMinggu: e.target.value})} className="w-full mt-1 px-3 py-2 border rounded-lg bg-gray-50" /></div>
              </div>
            </div>
            
            <div className="md:col-span-2 flex justify-end space-x-3 mt-4">
              <button type="button" onClick={resetForm} className="px-6 py-3 border border-gray-300 rounded-xl hover:bg-white text-gray-700 font-bold transition shadow-sm bg-gray-50">Batal</button>
              <button type="submit" disabled={isSubmitting} className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-blue-400 font-bold flex items-center shadow-md transition">
                {isSubmitting ? <Loader2 className="w-5 h-5 mr-2 animate-spin"/> : <Save className="w-5 h-5 mr-2"/>} Simpan ke Cloud
              </button>
            </div>
          </form>
        </div>
      )}

      {employees.length === 0 && !showForm ? (
        <div className="text-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-300">
          <p className="text-gray-500 font-medium">Belum ada karyawan. Klik Tambah Karyawan.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100 text-gray-700">
                <th className="p-4 border-b font-semibold">Profil Singkat</th>
                <th className="p-4 border-b font-semibold">Jadwal & Jam Kerja</th>
                <th className="p-4 border-b font-semibold">Gaji & Denda</th>
                <th className="p-4 border-b font-semibold text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {employees.map(emp => (
                <tr key={emp.id} className="border-b hover:bg-gray-50 transition">
                  <td className="p-4">
                    <div className="font-bold text-gray-800">{emp.name}</div>
                    <div className="text-sm text-gray-500 mb-1">User: <span className="font-mono bg-gray-200 px-1 rounded text-xs">{emp.username}</span></div>
                    <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded font-bold border border-blue-200">{emp.jabatan || 'Staff'}</span>
                  </td>
                  <td className="p-4 text-sm text-gray-600">
                    <div className="mb-1"><span className="font-semibold w-12 inline-block">Sen-Sab:</span> {emp.jamBuka || '07:00'} - {emp.jamTutup || '18:00'}</div>
                    <div className="mb-1"><span className="font-semibold w-12 inline-block">Minggu:</span> {emp.jamBukaMinggu || '09:00'} - {emp.jamTutupMinggu || '18:00'}</div>
                    <div className="text-xs font-bold text-purple-700 bg-purple-50 inline-block px-2 py-0.5 rounded border border-purple-200">Libur: {emp.hariLibur || 'Minggu'}</div>
                  </td>
                  <td className="p-4">
                    <div className="font-bold text-green-700 mb-1">{formatRupiah(emp.dailyWage)} <span className="text-xs font-normal text-gray-500">/hr</span></div>
                    <div className="text-xs font-semibold text-red-600">Denda: {formatRupiah(emp.dendaTelat)} <span className="font-normal text-gray-500">/telat</span></div>
                  </td>
                  <td className="p-4 text-center space-x-2 whitespace-nowrap">
                    <button onClick={() => handleEdit(emp)} className="text-blue-600 bg-blue-50 hover:bg-blue-100 hover:text-blue-800 p-2.5 rounded-lg transition" title="Edit Karyawan"><Edit className="w-5 h-5" /></button>
                    <button onClick={() => setDeleteConfirmId(emp.id)} className="text-red-600 bg-red-50 hover:bg-red-100 hover:text-red-800 p-2.5 rounded-lg transition" title="Hapus Karyawan"><Trash2 className="w-5 h-5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// --- Sub-Komponen Admin: Laporan Absensi ---
function TabLaporanAbsensi({ records }) {
  if (records.length === 0) return (
    <div className="text-center py-16 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
      <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
      <p className="text-gray-500 font-medium text-lg">Belum ada data absensi masuk di Cloud.</p>
    </div>
  );

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-800 mb-6 border-l-4 border-blue-600 pl-3">Log Absensi Cloud Seluruh Karyawan</h2>
      <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              <th className="p-4 border-b font-semibold">Waktu Masuk</th>
              <th className="p-4 border-b font-semibold">Nama Karyawan</th>
              <th className="p-4 border-b font-semibold">Status Keterangan</th>
              <th className="p-4 border-b font-semibold">Lokasi / GPS</th>
              <th className="p-4 border-b font-semibold text-center">Bukti Foto</th>
            </tr>
          </thead>
          <tbody>
            {records.map(record => (
              <tr key={record.id} className="border-b hover:bg-gray-50 transition">
                <td className="p-4 text-sm font-medium text-gray-700">{new Date(record.date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td className="p-4 font-bold text-gray-800">{record.employeeName}</td>
                <td className="p-4">
                   <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider ${
                        record.status === 'Hadir' ? 'bg-green-100 text-green-800 border border-green-200' :
                        record.status === 'Sakit' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' : 
                        record.status === 'Izin' ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'bg-purple-100 text-purple-800 border border-purple-200'
                      }`}>
                        {record.status}
                    </span>
                    {record.status === 'Hadir' && record.isLate && (
                      <span className="ml-2 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-red-100 text-red-800 border border-red-200 inline-block mt-1 sm:mt-0">
                        Telat
                      </span>
                    )}
                </td>
                <td className="p-4 text-sm">
                  {record.location ? (
                    <a href={`https://www.google.com/maps/search/?api=1&query=${record.location.lat},${record.location.lng}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-800 hover:underline flex items-center font-medium bg-blue-50 px-3 py-1.5 rounded-lg w-max border border-blue-100 transition">
                      <Map className="w-4 h-4 mr-2"/> Lihat di Peta
                    </a>
                  ) : <span className="text-gray-400 italic">Tidak ada GPS</span>}
                </td>
                <td className="p-4 text-center">
                  {record.photo ? (
                    <button onClick={() => window.open(record.photo)} className="bg-gray-100 hover:bg-gray-200 border border-gray-300 p-1 rounded-lg inline-block transition shadow-sm">
                      <img src={record.photo} alt="bukti" className="w-10 h-10 object-cover rounded" />
                    </button>
                  ) : <span className="text-gray-400 text-xs">-</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- Sub-Komponen Admin: Akumulasi Gaji ---
function TabAkumulasiGaji({ employees, records }) {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const formatRupiah = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka);

  const currentRealYear = new Date().getFullYear();
  const years = Array.from({ length: (currentRealYear + 10) - 2024 + 1 }, (_, i) => 2024 + i);

  const payrollData = employees.map(emp => {
    const empRecordsThisMonth = records.filter(r => {
      const d = new Date(r.date);
      return r.employeeId === emp.id && d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
    });

    const hadirCount = empRecordsThisMonth.filter(r => r.status === 'Hadir').length;
    const sakitCount = empRecordsThisMonth.filter(r => r.status === 'Sakit').length;
    const izinCount = empRecordsThisMonth.filter(r => r.status === 'Izin').length;
    const liburCount = empRecordsThisMonth.filter(r => r.status === 'Libur').length;
    const telatCount = empRecordsThisMonth.filter(r => r.status === 'Hadir' && r.isLate).length;
    
    const totalGajiKotor = hadirCount * emp.dailyWage;
    const totalDenda = telatCount * (emp.dendaTelat || 0);
    const totalGajiBersih = totalGajiKotor - totalDenda;
    
    const persentaseTelat = hadirCount > 0 ? Math.round((telatCount / hadirCount) * 100) : 0;
    const persentaseHadirTepatWaktu = hadirCount > 0 ? 100 - persentaseTelat : 0;

    return { ...emp, hadirCount, sakitCount, izinCount, liburCount, telatCount, persentaseTelat, persentaseHadirTepatWaktu, totalDenda, totalGajiBersih };
  });

  const totalPengeluaran = payrollData.reduce((acc, curr) => acc + curr.totalGajiBersih, 0);

  return (
    <div>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 space-y-4 md:space-y-0 bg-blue-50 p-5 rounded-2xl border border-blue-100">
        <h2 className="text-xl font-bold text-blue-900 flex items-center">
          <DollarSign className="w-6 h-6 mr-2" /> Rekapitulasi Gaji (Payroll)
        </h2>
        
        <div className="flex space-x-3 w-full md:w-auto">
          <select value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))} className="flex-1 md:w-40 border-2 border-blue-200 px-4 py-2.5 rounded-xl font-bold text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} className="flex-1 md:w-32 border-2 border-blue-200 px-4 py-2.5 rounded-xl font-bold text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      <div className="mb-6 bg-white border border-gray-200 shadow-sm p-6 rounded-2xl inline-block min-w-full sm:min-w-[300px]">
        <p className="text-gray-500 font-semibold mb-1">Estimasi Pengeluaran Gaji Bulan Ini</p>
        <h3 className="text-3xl font-black text-green-700">{formatRupiah(totalPengeluaran)}</h3>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              <th className="p-4 border-b font-semibold">Nama Karyawan</th>
              <th className="p-4 border-b font-semibold text-center">Hadir</th>
              <th className="p-4 border-b font-semibold text-center text-red-600">Telat</th>
              <th className="p-4 border-b font-semibold text-center">% Kedisiplinan</th>
              <th className="p-4 border-b font-semibold text-right">Potongan Denda</th>
              <th className="p-4 border-b font-semibold text-right bg-green-50 border-green-200">Total Gaji Bersih</th>
            </tr>
          </thead>
          <tbody>
            {payrollData.map(data => (
              <tr key={data.id} className="border-b hover:bg-gray-50 transition">
                <td className="p-4 font-bold text-gray-800">
                  {data.name}
                  <div className="text-xs font-normal text-gray-500 mt-1">Sakit: {data.sakitCount} | Izin: {data.izinCount}</div>
                </td>
                <td className="p-4 text-center font-black text-green-600 text-lg">{data.hadirCount}</td>
                <td className="p-4 text-center text-red-600 font-bold text-lg">{data.telatCount}</td>
                <td className="p-4 text-center">
                  {data.hadirCount > 0 ? (
                    <div className="flex flex-col items-center">
                      <div className="text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded border border-green-200 mb-1">{data.persentaseHadirTepatWaktu}% Tepat</div>
                      <div className="text-xs font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded border border-red-200">{data.persentaseTelat}% Telat</div>
                    </div>
                  ) : (
                    <span className="text-sm font-medium text-gray-400">-</span>
                  )}
                </td>
                <td className="p-4 text-right">
                  {data.totalDenda > 0 ? (
                    <span className="text-red-600 font-bold bg-red-50 px-2 py-1 rounded border border-red-100">- {formatRupiah(data.totalDenda)}</span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="p-4 text-right font-black text-green-800 bg-green-50/50 text-lg">{formatRupiah(data.totalGajiBersih)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-xl flex items-start">
        <AlertCircle className="w-5 h-5 text-yellow-600 mr-2 shrink-0 mt-0.5" />
        <p className="text-sm font-medium text-yellow-800">Gaji Bersih = (Jumlah Kehadiran × Gaji Harian) - (Jumlah Telat × Denda Terlambat). Ketidakhadiran (Sakit/Izin) tidak mendapat uang harian.</p>
      </div>
    </div>
  );
}

// --- Sub-Komponen Admin: Persetujuan Izin (CLOUD) ---
function TabPersetujuanIzin({ leaveRequests, showToast }) {
  const handleAction = async (id, status) => {
    try {
      await updateDoc(getDocPath('leaveRequests', id), { status });
      showToast(`Pengajuan berhasil ${status === 'Approved' ? 'disetujui' : 'ditolak'} di Cloud`);
    } catch(err) {
      showToast('Gagal memproses pengajuan', 'error');
    }
  };

  const formatDateLocal = (dateStr) => {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dateStr;
  };

  const sortedRequests = [...leaveRequests]; // Data sudah disortir dari Firebase listener

  if (leaveRequests.length === 0) return (
    <div className="text-center py-16 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
      <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
      <p className="text-gray-500 font-medium text-lg">Belum ada pengajuan izin/sakit di Cloud.</p>
    </div>
  );

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-800 mb-6 border-l-4 border-blue-600 pl-3">Persetujuan Izin & Sakit Karyawan</h2>
      <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              <th className="p-4 border-b font-semibold">Tgl Izin Diminta</th>
              <th className="p-4 border-b font-semibold">Karyawan</th>
              <th className="p-4 border-b font-semibold">Jenis</th>
              <th className="p-4 border-b font-semibold">Alasan Detail</th>
              <th className="p-4 border-b font-semibold text-center">Status</th>
              <th className="p-4 border-b font-semibold text-center">Aksi (Admin)</th>
            </tr>
          </thead>
          <tbody>
            {sortedRequests.map(req => (
              <tr key={req.id} className={`border-b transition hover:bg-gray-50 ${req.status === 'Pending' ? 'bg-blue-50/30' : ''}`}>
                <td className="p-4 font-bold text-gray-800">{formatDateLocal(req.date)}</td>
                <td className="p-4 font-bold text-gray-800">{req.employeeName}</td>
                <td className="p-4">
                  <span className={`px-3 py-1 rounded-lg text-xs font-bold uppercase ${req.type === 'Sakit' ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' : 'bg-blue-100 text-blue-800 border border-blue-200'}`}>{req.type}</span>
                </td>
                <td className="p-4 text-sm text-gray-600 max-w-[200px]">{req.reason}</td>
                <td className="p-4 text-center">
                  <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide inline-block ${req.status === 'Approved' ? 'bg-green-100 text-green-800 border border-green-200' : req.status === 'Rejected' ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-gray-200 text-gray-800 border border-gray-300 animate-pulse'}`}>
                    {req.status === 'Approved' ? 'Disetujui' : req.status === 'Rejected' ? 'Ditolak' : 'Menunggu'}
                  </span>
                </td>
                <td className="p-4 text-center">
                  {req.status === 'Pending' ? (
                    <div className="flex justify-center space-x-2">
                      <button onClick={() => handleAction(req.id, 'Approved')} className="flex items-center space-x-1 bg-green-600 text-white hover:bg-green-700 px-3 py-2 rounded-lg text-xs font-bold shadow-sm transition" title="Setujui">
                        <Check className="w-4 h-4"/> <span>Setuju</span>
                      </button>
                      <button onClick={() => handleAction(req.id, 'Rejected')} className="flex items-center space-x-1 bg-red-600 text-white hover:bg-red-700 px-3 py-2 rounded-lg text-xs font-bold shadow-sm transition" title="Tolak">
                        <X className="w-4 h-4"/> <span>Tolak</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-gray-400 text-sm font-medium italic">Selesai</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- Sub-Komponen Admin: Pengaturan Akun (CLOUD) ---
function TabPengaturanAdmin({ adminData, currentUser, setCurrentUser, showToast, appLogo }) {
  const [editUsername, setEditUsername] = useState(adminData.username || 'admin');
  const [editPassword, setEditPassword] = useState(adminData.password || 'admin');
  const [confirmPassword, setConfirmPassword] = useState(adminData.password || 'admin');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (editPassword !== confirmPassword) {
      return showToast('Password dan Konfirmasi Password tidak cocok!', 'error');
    }
    setIsSubmitting(true);
    try {
      await setDoc(getDocPath('adminSettings', 'credentials'), { username: editUsername, password: editPassword });
      setCurrentUser({ ...currentUser, username: editUsername, password: editPassword });
      showToast('Profil admin berhasil diperbarui di Cloud!');
    } catch(err) {
      showToast('Gagal update admin data.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          await setDoc(getDocPath('adminSettings', 'branding'), { logo: reader.result });
          showToast('Logo berhasil diunggah ke Cloud!');
        } catch(err) {
          showToast('Gagal mengunggah logo ke Cloud.', 'error');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = async () => {
    try {
      await setDoc(getDocPath('adminSettings', 'branding'), { logo: null });
      showToast('Logo dihapus dari Cloud.');
    } catch(err) {
      showToast('Gagal menghapus logo.', 'error');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-10">
      
      {/* Bagian Pengaturan Tampilan */}
      <div className="bg-white border border-gray-200 p-6 sm:p-8 rounded-2xl shadow-sm">
        <h2 className="text-xl font-bold text-gray-800 mb-6 border-b pb-2 flex items-center">
          <ImageIcon className="w-6 h-6 mr-3 text-blue-600" /> Pengaturan Tampilan Sistem
        </h2>
        <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 flex flex-col items-center sm:flex-row sm:items-start space-y-6 sm:space-y-0 sm:space-x-8">
          <div className="w-40 h-40 bg-white border-2 border-dashed border-gray-300 hover:border-blue-400 transition-colors rounded-2xl flex items-center justify-center overflow-hidden shrink-0 shadow-sm relative group">
            {appLogo ? (
              <img src={appLogo} alt="Logo" className="w-full h-full object-contain p-4" />
            ) : (
              <div className="text-gray-400 flex flex-col items-center">
                <Users className="w-10 h-10 mb-2" />
                <span className="text-sm font-bold">Logo Bawaan</span>
              </div>
            )}
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleLogoUpload} 
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
              title="Klik untuk ganti logo"
            />
            <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center transition-opacity">
              <span className="text-white font-bold text-sm">Ubah Logo</span>
            </div>
          </div>
          <div className="flex-1 text-center sm:text-left">
            <h3 className="font-bold text-gray-800 text-lg mb-2">Logo Halaman Login</h3>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">Unggah logo perusahaan atau toko Anda untuk ditampilkan pada halaman awal. Disarankan menggunakan gambar dengan format <span className="font-bold">PNG transparan</span> agar terlihat lebih menyatu dan profesional.</p>
            <div className="flex flex-wrap justify-center sm:justify-start gap-3">
              <label className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl cursor-pointer transition font-bold shadow-sm inline-block active:scale-95">
                <span className="flex items-center"><Camera className="w-4 h-4 mr-2"/> Unggah Logo</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {appLogo && (
                <button onClick={handleRemoveLogo} className="bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border border-red-200 px-5 py-2.5 rounded-xl transition font-bold shadow-sm flex items-center active:scale-95">
                  <Trash2 className="w-4 h-4 mr-2"/> Hapus Logo
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bagian Pengaturan Akun */}
      <div className="bg-white border border-gray-200 p-6 sm:p-8 rounded-2xl shadow-sm">
        <h2 className="text-xl font-bold text-gray-800 mb-6 border-b pb-2 flex items-center">
          <Settings className="w-6 h-6 mr-3 text-blue-600" /> Kredensial Akses Owner (Admin)
        </h2>
        <form onSubmit={handleUpdateProfile} className="space-y-6 max-w-md">
          <div>
            <label className="block text-gray-700 font-bold mb-2">Username Akses Admin</label>
            <input 
              type="text" 
              required 
              value={editUsername} 
              onChange={e => setEditUsername(e.target.value)} 
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 font-mono" 
            />
          </div>
          <div>
            <label className="block text-gray-700 font-bold mb-2">Password Baru</label>
            <div className="relative">
              <input 
                type={showEditPassword ? "text" : "password"} 
                required 
                value={editPassword} 
                onChange={e => setEditPassword(e.target.value)} 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 pr-12 font-mono" 
              />
              <button 
                type="button" 
                onClick={() => setShowEditPassword(!showEditPassword)} 
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
              >
                {showEditPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-gray-700 font-bold mb-2">Ketik Ulang Password Baru</label>
            <div className="relative">
              <input 
                type={showConfirmPassword ? "text" : "password"} 
                required 
                value={confirmPassword} 
                onChange={e => setConfirmPassword(e.target.value)} 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 pr-12 font-mono" 
              />
              <button 
                type="button" 
                onClick={() => setShowConfirmPassword(!showConfirmPassword)} 
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600"
              >
                {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold py-4 rounded-xl shadow-md transition text-lg mt-6 flex justify-center items-center active:scale-[0.98]">
            {isSubmitting ? <Loader2 className="w-6 h-6 mr-2 animate-spin" /> : <Save className="w-6 h-6 mr-2" />}
            Simpan Pembaruan Admin
          </button>
        </form>
      </div>
    </div>
  );
}