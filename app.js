import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-analytics.js";
import {
  getFirestore,
  collection,
  onSnapshot,
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDMb5d2V6lolBoDh30FnAC-Gpwlvm3vbFg",
  authDomain: "shuttle-driver-app-3c7eb.firebaseapp.com",
  projectId: "shuttle-driver-app-3c7eb",
  storageBucket: "shuttle-driver-app-3c7eb.firebasestorage.app",
  messagingSenderId: "567563435558",
  appId: "1:567563435558:web:0f6b5294f29a982c9830e7",
  measurementId: "G-7VMHN5R3HG"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = getFirestore(app);

let trips = []; // Replaced by Firebase Live Sync
let liveAlerts = []; // Replaced by Firebase Live Sync
let globalDrivers = []; // Caches drivers to prevent duplicates

const todayLabel = document.getElementById("todayLabel");
const revenueValue = document.getElementById("revenueValue");
const revenueTrend = document.getElementById("revenueTrend");
const openOrdersValue = document.getElementById("openOrdersValue");
const openOrdersTrend = document.getElementById("openOrdersTrend");
const completionRateValue = document.getElementById("completionRateValue");
const completionRateTrend = document.getElementById("completionRateTrend");
const avgOrderValue = document.getElementById("avgOrderValue");
const avgOrderTrend = document.getElementById("avgOrderTrend");
const syncButton = document.getElementById("syncButton");
const overlay = document.getElementById("overlay");
const mobileNavToggle = document.getElementById("mobileNavToggle");
const navLinks = document.querySelectorAll("[data-nav-link]");

// New elements for Multi-page routing and Firebase Actions
const pages = {
  overview: document.getElementById("page-overview"),
  drivers: document.getElementById("page-drivers"),
};
const broadcastForm = document.getElementById("broadcastForm");
const broadcastInput = document.getElementById("broadcastInput");
const driverModal = document.getElementById("driverModal");
const driverForm = document.getElementById("driverForm");
const alertList = document.getElementById("alertList");
const eventForm = document.getElementById("eventForm");

const formatDate = (date) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));

function renderKPIs() {
  const activeTrips = trips.filter((t) => {
    const s = String(t.status).toLowerCase();
    return s === "started" || s === "in transit";
  });
  const completedTrips = trips.filter((t) => {
    const s = String(t.status).toLowerCase();
    return s === "completed" || s === "arrived" || s === "done";
  }).length;
  const totalPassengers = trips.reduce((sum, t) => sum + (Number(t.passengers) || 0), 0);
  const completionRate = trips.length ? (completedTrips / trips.length) * 100 : 0;

  revenueValue.textContent = String(activeTrips.length); // Active Shuttles
  openOrdersValue.textContent = String(trips.length);    // Total Trips logged
  completionRateValue.textContent = `${completionRate.toFixed(1)}%`;
  avgOrderValue.textContent = String(totalPassengers);   // Total Passengers transported

  revenueTrend.textContent = "Shuttles currently on the road";
  openOrdersTrend.textContent = "Total trips logged today";
  completionRateTrend.textContent = `${completedTrips} trips finished`;
  avgOrderTrend.textContent = "Passengers transported";
}

function renderAlerts() {
  const active = trips.filter((t) => {
    const s = String(t.status).toLowerCase();
    return s === "started" || s === "in transit";
  }).length;
  const waiting = trips.filter((t) => {
    const s = String(t.status).toLowerCase();
    return s === "waiting" || s === "idle" || s === "offline";
  }).length;

  let alerts = [
    {
      title: "Fleet Status",
      message:
        active > 0 ? `${active} shuttles are currently active.` : "All shuttles are currently waiting or offline.",
    },
    {
      title: "Waiting Drivers",
      message: waiting > 0 ? `${waiting} drivers are ready to start their trip.` : "No drivers are idle.",
    },
  ];

  // Add the 3 most recent Student Alerts to the dashboard
  const recentStudentAlerts = liveAlerts
    .sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0))
    .slice(0, 3);

  recentStudentAlerts.forEach((a) => {
    alerts.push({ title: "Broadcasted Alert", message: a.message });
  });

  alertList.innerHTML = "";
  alerts.forEach((alert) => {
    const item = document.createElement("li");
    item.innerHTML = `<h4>${alert.title}</h4><p>${alert.message}</p>`;
    alertList.append(item);
  });
}

function renderChart() {
  const canvas = document.getElementById("revenueChart");
  const context = canvas.getContext("2d");
  if (!context) return;

  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);

  // Get only currently active shuttles to plot live data
  const activeShuttles = trips.filter(t => {
    const s = String(t.status).toLowerCase();
    return s === "started" || s === "in transit";
  });

  if (activeShuttles.length === 0) {
    context.fillStyle = "#94a3b8";
    context.font = "14px IBM Plex Sans";
    context.textAlign = "center";
    context.fillText("No active shuttles on the road.", width / 2, height / 2);
    return;
  }

  const labels = activeShuttles.map(t => String(t.driverName).split(" ")[0] || "Bus");
  const data = activeShuttles.map(t => Number(t.passengers) || 0);
  const max = Math.max(...data, 10); // Minimum scale of 10

  const chartX = 50;
  const chartY = 24;
  const chartW = width - 80;
  const chartH = height - 56;

  context.lineWidth = 1;
  context.strokeStyle = "rgba(148, 163, 184, 0.2)";
  for (let i = 0; i <= 4; i += 1) {
    const y = chartY + (chartH / 4) * i;
    context.beginPath();
    context.moveTo(chartX, y);
    context.lineTo(chartX + chartW, y);
    context.stroke();
  }

  const barWidth = Math.min(60, (chartW / data.length) - 20);
  data.forEach((value, idx) => {
    const x = chartX + (idx * (chartW / data.length)) + (chartW / data.length) / 2 - barWidth / 2;
    const barHeight = (value / max) * chartH;
    const y = chartY + chartH - barHeight;

    const gradient = context.createLinearGradient(0, y, 0, chartY + chartH);
    gradient.addColorStop(0, "rgba(56, 189, 248, 0.8)");
    gradient.addColorStop(1, "rgba(56, 189, 248, 0.2)");

    context.fillStyle = gradient;
    context.fillRect(x, y, barWidth, barHeight);

    context.fillStyle = "#94a3b8";
    context.font = "12px IBM Plex Sans";
    context.textAlign = "center";
    context.fillText(labels[idx], x + barWidth / 2, chartY + chartH + 20);

    context.fillStyle = "#38bdf8";
    context.font = "bold 12px IBM Plex Sans";
    context.fillText(value, x + barWidth / 2, y - 8);
  });
}

function applyDashboardState() {
  renderKPIs();
  renderAlerts();
  renderChart();
}

function closeMobileNav() {
  document.body.classList.remove("nav-open");
  mobileNavToggle.setAttribute("aria-expanded", "false");
  overlay.hidden = true;
}

function toggleMobileNav() {
  const isOpen = document.body.classList.toggle("nav-open");
  mobileNavToggle.setAttribute("aria-expanded", String(isOpen));
  overlay.hidden = !isOpen;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setTodayLabel() {
  const now = new Date();
  todayLabel.textContent = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

syncButton.addEventListener("click", () => {
  syncButton.disabled = true;
  const previousLabel = syncButton.textContent;
  syncButton.textContent = "Syncing...";
  window.setTimeout(() => {
    syncButton.disabled = false;
    syncButton.textContent = previousLabel;
  }, 1100);
});

mobileNavToggle.addEventListener("click", toggleMobileNav);
overlay.addEventListener("click", closeMobileNav);
navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    navLinks.forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
    
    const targetPage = link.getAttribute("data-nav-link");
    Object.keys(pages).forEach(key => {
      if (pages[key]) {
        pages[key].classList.toggle("active", key === targetPage);
      }
    });

    closeMobileNav();
  });
});

window.addEventListener("resize", () => {
  renderChart();
  if (window.innerWidth > 860) {
    closeMobileNav();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !overlay.hidden) {
    closeMobileNav();
  }
});

setTodayLabel();
applyDashboardState();

// --- ADMIN ACTIONS: ALERTS & DRIVERS ---
broadcastForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = broadcastInput.value.trim();
  if (!message) return;
  
  try {
    await addDoc(collection(db, "student_alerts"), {
      message: message,
      timestamp: serverTimestamp(),
      active: true
    });
    
    broadcastInput.value = "";
    setTimeout(() => {
      alert("Alert successfully broadcasted to Student App!");
    }, 10);
  } catch (error) {
    console.error("Error broadcasting alert:", error);
    alert("Failed to broadcast alert.");
  }
});

// --- EVENT MANAGER ---
if (eventForm) {
  eventForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitBtn = eventForm.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Publishing...";
    }

    const title = document.getElementById("eventTitle").value.trim();
    const date = document.getElementById("eventDate").value.trim();
    const desc = document.getElementById("eventDesc").value.trim();

    try {
      await addDoc(collection(db, "campus_events"), {
        title: title,
        date: date,
        description: desc,
        timestamp: serverTimestamp()
      });
      
      eventForm.reset();
      setTimeout(() => alert("Event published to Student App successfully!"), 10);
    } catch (error) {
      console.error("Error creating event: ", error);
      setTimeout(() => alert("Failed to publish event."), 10);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Publish Event";
      }
    }
  });
}

document.getElementById("openDriverModal").addEventListener("click", () => {
  driverModal.showModal();
  overlay.hidden = false;
});
document.getElementById("closeDriverModal").addEventListener("click", () => {
  driverModal.close();
  overlay.hidden = true;
  driverForm.reset();
});

driverForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitBtn = driverForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = "Saving...";

  // 1. Capture the form values
  const name = document.getElementById("driverName").value.trim();
  const busNo = document.getElementById("driverBus").value.trim();
  const pin = document.getElementById("driverPin").value.trim();

  // 2. OPTIMISTIC UI: Close the modal instantly and reset the form/button!
  driverModal.close();
  overlay.hidden = true;
  driverForm.reset();
  submitBtn.disabled = false;
  submitBtn.textContent = "Save Driver";

  try {
    // 3. Process in the background: Check for duplicates
    const isDuplicate = globalDrivers.some(d => {
      const existingName = String(d.name || d.driverName || "").toLowerCase().trim();
      const existingBus = String(d.busNumber || d.busNo || "").toLowerCase().trim();
      const newName = String(name).toLowerCase().trim();
      const newBus = String(busNo).toLowerCase().trim();

      return (existingName !== "" && existingName === newName) || 
             (existingBus !== "" && existingBus === newBus);
    });

    if (isDuplicate) {
      setTimeout(() => {
        alert(`Error: Driver "${name}" or Bus "${busNo}" already exists in the system!`);
      }, 10);
      return;
    }

    // 4. Save the unique driver to Firebase
    const driverId = "DRV-" + Math.floor(1000 + Math.random() * 9000);
    
    await setDoc(doc(db, "drivers", driverId), {
      name: name,
      driverName: name,
      busNumber: busNo,
      busNo: busNo,
      pin: pin,
      passcode: pin,
      active: true,
      driverId: driverId
    });
    
    setTimeout(() => {
      alert("Driver created successfully! Auto-generated ID: " + driverId);
    }, 10);
  } catch (error) {
    console.error("Error creating driver: ", error);
    setTimeout(() => {
      alert("Failed to create driver. Check your internet connection.");
    }, 10);
  }
});

// --- FIREBASE REAL-TIME SYNC ---
onSnapshot(collection(db, "shuttles"), (snapshot) => {
  const liveTrips = [];
  
  snapshot.forEach((docSnap) => {
    const data = docSnap.data();
    const dateObj = data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date();
    
    liveTrips.push({
      id: docSnap.id,
      driverName: `${data.driverName || 'Unknown'} (${data.busNumber || 'N/A'})`,
      route: data.routeTitle || (data.originCampus ? `${data.originCampus} -> ${data.destinationCampus}` : 'No route active'),
      status: data.tripState || 'waiting',
      passengers: data.passengers || data.passengerCount || 0,
      date: dateObj.toISOString().slice(0, 10),
    });
  });

  trips = liveTrips;
  applyDashboardState();
}, (error) => {
  console.error("Firestore Shuttles Error:", error);
  alert("Database Error: " + error.message);
});

onSnapshot(collection(db, "drivers"), (snapshot) => {
  const driversTableBody = document.getElementById("driversTableBody");
  if (!driversTableBody) return;
  
  driversTableBody.innerHTML = "";
  globalDrivers = []; // Clear and rebuild cache
  snapshot.forEach((docSnap) => {
    const data = docSnap.data();
    globalDrivers.push(data); // Cache for duplicate prevention
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHtml(docSnap.id)}</td>
      <td>${escapeHtml(data.name || data.driverName || "N/A")}</td>
      <td>${escapeHtml(data.busNumber || data.busNo || "N/A")}</td>
      <td>${escapeHtml(data.pin || data.passcode || "***")}</td>
      <td>
        <button class="soft-btn delete-driver-btn" data-id="${escapeHtml(docSnap.id)}" style="color: #ef4444; border-color: #ef4444; padding: 4px 8px; font-size: 12px;">Remove</button>
      </td>
    `;
    driversTableBody.append(row);
  });

  // Attach event listeners to the new delete buttons
  document.querySelectorAll(".delete-driver-btn").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      const driverId = e.target.getAttribute("data-id");
      if (confirm(`Are you sure you want to permanently delete driver ${driverId}?`)) {
        try {
          e.target.disabled = true;
          e.target.textContent = "Deleting...";
          await deleteDoc(doc(db, "drivers", driverId));
        } catch (err) {
          console.error("Error deleting driver:", err);
          alert("Failed to delete driver.");
          e.target.disabled = false;
          e.target.textContent = "Remove";
        }
      }
    });
  });
}, (error) => {
  console.error("Firestore Drivers Error:", error);
  alert("Database Error: " + error.message);
});

// Real-time sync for the Student Alerts panel
onSnapshot(collection(db, "student_alerts"), (snapshot) => {
  const alerts = [];
  snapshot.forEach((docSnap) => {
    alerts.push(docSnap.data());
  });
  liveAlerts = alerts;
  applyDashboardState();
}, (error) => {
  console.error("Firestore Alerts Error:", error);
});
