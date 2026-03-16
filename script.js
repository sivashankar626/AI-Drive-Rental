// 1. SUPABASE CONFIGURATION
const supabaseUrl = 'https://curaizoyxwllbpxpjpxw.supabase.co'; 
const supabaseKey = 'sb_publishable_-6yUMtRI6Uz4WhcsuiBktQ_LN_smuRh'; // Ensure this is your correct Anon Key
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

// Global State
let startKmReading = 0;
let map, marker; 
window.currentRates = { bike: 10, car: 25, bus: 80 };

// --- 2. SMART PRICING AI ---
function applySmartPricing() {
    const insightBox = document.getElementById('priceInsight');
    const insightText = document.getElementById('insightText');
    const now = new Date();
    const isWeekend = [0, 6].includes(now.getDay());
    const isNight = now.getHours() >= 22 || now.getHours() <= 5;
    
    let surge = 1.0;
    let msg = "Standard rates applied. Drive safe!";

    if (isWeekend) {
        surge = 1.25;
        msg = "<b>Weekend Rush:</b> 25% surge applied for high demand.";
    } else if (isNight) {
        surge = 1.15;
        msg = "<b>Night Safety:</b> 15% service charge added for late-night trips.";
    }

    if (surge > 1.0) {
        window.currentRates = {
            bike: Math.round(10 * surge),
            car: Math.round(25 * surge),
            bus: Math.round(80 * surge)
        };
        insightBox.style.display = "flex";
        insightText.innerHTML = msg;
    }
}

// --- 3. GPS TERMINAL (LIVE SIMULATION) ---
function initGPS(vType) {
    const defaultCoords = [11.6643, 78.1460]; // Salem Base
    
    if (map) map.remove();
    map = L.map('map').setView(defaultCoords, 15);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    }).addTo(map);

    const customIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="background-color: #6c5ce7; width: 15px; height: 15px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.3);"></div>`,
        iconSize: [15, 15],
        iconAnchor: [7, 7]
    });

    marker = L.marker(defaultCoords, { icon: customIcon }).addTo(map)
        .bindPopup(`<b>${vType.toUpperCase()}</b> <br> Tracking Active 🛰️`).openPopup();

    // Simulating Movement for Project Demo
    setInterval(() => {
        const lat = marker.getLatLng().lat + (Math.random() - 0.5) * 0.001;
        const lng = marker.getLatLng().lng + (Math.random() - 0.5) * 0.001;
        const newPos = new L.LatLng(lat, lng);
        marker.setLatLng(newPos);
        map.panTo(newPos);
    }, 4000);
}

// --- 4. LICENSE SCANNER (AI OCR) ---
document.getElementById('licenseUpload').addEventListener('change', async function(e) {
    const file = e.target.files[0];
    const status = document.getElementById('ocrStatus');
    if (!file) return;

    status.innerHTML = '<i class="fas fa-spinner fa-spin"></i> AI Scanning...';
    
    try {
        const { data: { text } } = await Tesseract.recognize(file, 'eng');
        const dlMatch = text.match(/[A-Z]{2}[0-9]{2}[0-9A-Z]{1,11}/);
        
        if (dlMatch) {
            document.getElementById('license').value = dlMatch[0];
            status.innerHTML = '<b style="color: #2ecc71;"><i class="fas fa-check-circle"></i> DL Verified</b>';
        } else {
            status.innerHTML = '<b style="color: #e74c3c;">Manual input required.</b>';
        }
    } catch (err) {
        status.innerHTML = 'Error scanning photo.';
    }
});

// --- 5. BOOKING SUBMISSION ---
document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('submitBtn');
    const vType = document.getElementById('vehicleSelect').value;

    btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Booking...';
    btn.disabled = true;

    const startInput = prompt(`Current Odometer (KM) for ${vType}:`, "1050");
    startKmReading = parseFloat(startInput) || 0;

    const customerData = {
        full_name: document.getElementById('name').value,
        mobile: document.getElementById('mobile').value,
        email: document.getElementById('email').value || "N/A",
        aadhar_id: document.getElementById('aadhar').value,
        license_no: document.getElementById('license').value,
        vehicle_type: vType,
        created_at: new Date()
    };

    try {
        const { error } = await supabaseClient.from('customers').insert([customerData]);
        if (error) throw error;

        document.getElementById('statusMessage').innerHTML = `<p style="color:#2ecc71; font-weight:bold;">Trip Started Successfully!</p>`;
        document.getElementById('trip-end-section').style.display = 'block';
        
        initGPS(vType);
        fetchBookings(); // Refresh Dashboard
        
        // Scroll to map
        document.getElementById('map-terminal').scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
        alert("Supabase Error: " + err.message);
        btn.disabled = false;
        btn.innerText = "Confirm Booking";
    }
});

// --- 6. ADMIN DASHBOARD LOGIC ---
async function fetchBookings() {
    const tableBody = document.getElementById('booking-list');
    
    const { data, error } = await supabaseClient
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error("Fetch Error:", error);
        return;
    }

    tableBody.innerHTML = data.length ? "" : '<tr><td colspan="5" style="text-align:center;">No recent bookings found.</td></tr>';

    data.forEach(item => {
        tableBody.innerHTML += `
            <tr>
                <td><b>${item.full_name}</b></td>
                <td>${item.mobile}</td>
                <td><span class="badge" style="background:#efeeff; color:#6c5ce7;">${item.vehicle_type}</span></td>
                <td><code>${item.license_no}</code></td>
                <td><span style="color:#2ecc71;"><i class="fas fa-check-circle"></i> Active</span></td>
            </tr>
        `;
    });
}

// --- 7. FINAL BILLING ---
function calculateFinalBill() {
    const endKm = parseFloat(document.getElementById('endKm').value);
    const vType = document.getElementById('vehicleSelect').value;
    const billDiv = document.getElementById('finalBillDisplay');

    if (!endKm || endKm <= startKmReading) {
        alert("Invalid End KM reading!");
        return;
    }

    const totalKm = endKm - startKmReading;
    const rate = window.currentRates[vType];
    const totalAmount = totalKm * rate;

    billDiv.innerHTML = `
        <div style="background:#f8f9fa; padding:15px; border-radius:10px; border:2px solid #6c5ce7;">
            <h4 style="color:#6c5ce7;">Invoice Details</h4>
            <p>Distance: <b>${totalKm} KM</b></p>
            <p>Rate per KM: <b>₹${rate}</b></p>
            <hr>
            <h2 style="margin-top:10px;">Total: ₹${totalAmount.toLocaleString('en-IN')}</h2>
            <button onclick="window.print()" style="margin-top:10px; background:#2d3436;">Download Receipt</button>
        </div>
    `;
}

// --- 8. AI CHATBOT LOGIC ---
function toggleChat() {
    const win = document.getElementById('chat-window');
    win.style.display = win.style.display === 'flex' ? 'none' : 'flex';
}

function sendMessage() {
    const input = document.getElementById('chat-input');
    const msg = input.value.trim();
    if (!msg) return;

    const body = document.getElementById('chat-body');
    body.innerHTML += `<div style="text-align:right; margin:10px 0;"><span style="background:#6c5ce7; color:white; padding:8px 12px; border-radius:15px; font-size:0.85rem;">${msg}</span></div>`;
    
    // AI Response Simulation
    setTimeout(() => {
        let reply = "I can help you with bookings and tracking. Try asking 'where is my location?'";
        if(msg.toLowerCase().includes("price")) reply = "Our rates: Bike ₹10, Car ₹25, Bus ₹80 per KM.";
        if(msg.toLowerCase().includes("location")) reply = "We are based in Salem, but provide service across Tamil Nadu!";
        
        body.innerHTML += `<div style="text-align:left; margin:10px 0;"><span style="background:#eee; padding:8px 12px; border-radius:15px; font-size:0.85rem;">${reply}</span></div>`;
        body.scrollTop = body.scrollHeight;
    }, 600);
    
    input.value = "";
}

// Initial Load
window.onload = () => {
    applySmartPricing();
    fetchBookings();
};