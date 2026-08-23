document.addEventListener("DOMContentLoaded", () => {
  // Initialize Lucide Icons
  if (window.lucide) {
    lucide.createIcons();
  }

  // Live Digital Clock
  const clockEl = document.getElementById("live-clock");
  if (clockEl) {
    function updateClock() {
      const now = new Date();
      clockEl.textContent = now.toTimeString().split(" ")[0];
    }
    setInterval(updateClock, 1000);
    updateClock();
  }

  // View Navigation Switcher
  const allViews = {
    dashboard: document.getElementById("view-dashboard"),
    cameras: document.getElementById("view-cameras"),
    tracking: document.getElementById("view-tracking"),
    analytics: document.getElementById("view-analytics"),
    alerts: document.getElementById("view-alerts"),
    network: document.getElementById("view-network")
  };

  const navItems = document.querySelectorAll(".nav-menu .nav-item");
  navItems.forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const viewName = item.getAttribute("data-view");

      navItems.forEach(i => i.classList.remove("active"));
      item.classList.add("active");

      Object.keys(allViews).forEach(key => {
        if (allViews[key]) {
          if (key === viewName) {
            allViews[key].classList.remove("hidden");
          } else {
            allViews[key].classList.add("hidden");
          }
        }
      });

      // Recalculate Leaflet map sizes after unhiding
      setTimeout(() => {
        if (viewName === "dashboard" && window.appMaps?.mainMap) {
          window.appMaps.mainMap.invalidateSize();
        } else if (viewName === "tracking" && window.appMaps?.trackingMap) {
          window.appMaps.trackingMap.invalidateSize();
        } else if (viewName === "network" && window.appMaps?.networkMap) {
          window.appMaps.networkMap.invalidateSize();
        }
      }, 200);
    });
  });

  // Feature: Interactive Vehicle Tracking Search
  const searchBtn = document.querySelector(".tracking-search-box button");
  const searchInput = document.querySelector(".tracking-search-box input");

  if (searchBtn && searchInput && window.CityTrackData) {
    searchBtn.addEventListener("click", () => {
      const plateQuery = searchInput.value.trim().toUpperCase();
      const vehicle = window.CityTrackData.vehicles.find(v => v.plate === plateQuery);

      if (vehicle) {
        document.querySelector(".vehicle-plate").textContent = vehicle.plate;
        document.querySelector(".vehicle-type").textContent = vehicle.model;
        
        const rows = vehicle.history.map(h => `
          <tr>
            <td>${h.id}</td>
            <td>10 May ${h.time}</td>
            <td>${h.camera}</td>
            <td>${h.location}</td>
            <td><span class="tag-status">${h.event}</span></td>
          </tr>
        `).join("");
        
        document.querySelector("#view-tracking tbody").innerHTML = rows;
      } else {
        alert("Vehicle not found in database. Try: GJ01AB1234 or GJ05CD5678");
      }
    });
  }

  // Feature: Alerts Table Filter by Severity
  const severitySelect = document.querySelector("#view-alerts .filter-controls select:last-child");
  if (severitySelect && window.CityTrackData) {
    severitySelect.innerHTML = `
      <option value="ALL">All Severity</option>
      <option value="Critical">Critical</option>
      <option value="High">High</option>
      <option value="Medium">Medium</option>
      <option value="Low">Low</option>
    `;

    severitySelect.addEventListener("change", (e) => {
      const val = e.target.value;
      const filtered = val === "ALL" 
        ? window.CityTrackData.alerts 
        : window.CityTrackData.alerts.filter(a => a.severity === val);

      const rows = filtered.map(a => `
        <tr>
          <td>${a.time}</td>
          <td>${a.type}</td>
          <td><b>${a.plate}</b></td>
          <td>${a.location}</td>
          <td>${a.camera}</td>
          <td><span class="alert-badge ${getBadgeClass(a.severity)}">${a.severity}</span></td>
          <td><span class="status-badge ${a.status === 'New' ? 'orange' : 'green'}">${a.status}</span></td>
        </tr>
      `).join("");

      document.querySelector("#view-alerts tbody").innerHTML = rows;
    });
  }

  function getBadgeClass(severity) {
    switch (severity) {
      case "Critical": return "red";
      case "High": return "orange";
      case "Medium": return "yellow";
      default: return "green";
    }
  }
});