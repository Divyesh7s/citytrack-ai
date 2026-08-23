document.addEventListener("DOMContentLoaded", () => {
  const commonSparklineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: true } },
    scales: {
      x: { display: false },
      y: { display: false }
    },
    elements: {
      point: { radius: 0 },
      line: { tension: 0.4, borderWidth: 2 }
    }
  };

  // 1. Traffic Density Sparkline
  const elDensity = document.getElementById('densityChart');
  if (elDensity) {
    new Chart(elDensity.getContext('2d'), {
      type: 'line',
      data: {
        labels: ['12AM', '3AM', '6AM', '9AM', '12PM', '3PM', '6PM', '9PM', '12AM'],
        datasets: [{
          data: [20, 15, 30, 75, 60, 55, 85, 70, 68],
          borderColor: '#EF4444',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          fill: true
        }]
      },
      options: commonSparklineOptions
    });
  }

  // 2. Average Speed Sparkline
  const elSpeed = document.getElementById('speedChart');
  if (elSpeed) {
    new Chart(elSpeed.getContext('2d'), {
      type: 'line',
      data: {
        labels: ['12AM', '3AM', '6AM', '9AM', '12PM', '3PM', '6PM', '9PM', '12AM'],
        datasets: [{
          data: [65, 70, 60, 35, 45, 50, 30, 40, 42],
          borderColor: '#3B82F6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          fill: true
        }]
      },
      options: commonSparklineOptions
    });
  }

  // 3. Vehicle Count Sparkline
  const elCount = document.getElementById('countChart');
  if (elCount) {
    new Chart(elCount.getContext('2d'), {
      type: 'line',
      data: {
        labels: ['12AM', '3AM', '6AM', '9AM', '12PM', '3PM', '6PM', '9PM', '12AM'],
        datasets: [{
          data: [400, 200, 500, 1500, 1100, 1000, 1800, 1400, 1248],
          borderColor: '#A855F7',
          backgroundColor: 'rgba(168, 85, 247, 0.1)',
          fill: true
        }]
      },
      options: commonSparklineOptions
    });
  }

  // 4. Dashboard Traffic Distribution Donut
  const elDist = document.getElementById('distributionChart');
  if (elDist) {
    new Chart(elDist.getContext('2d'), {
      type: 'doughnut',
      data: {
        datasets: [{
          data: [62, 25, 8, 5],
          backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#A855F7'],
          borderWidth: 0,
          cutout: '75%'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  }

  // 5. Traffic Flow Trend Chart
  const elFlow = document.getElementById('flowTrendChart');
  if (elFlow) {
    new Chart(elFlow.getContext('2d'), {
      type: 'line',
      data: {
        labels: ['12 AM', '04 AM', '08 AM', '12 PM', '04 PM', '08 PM', '12 AM'],
        datasets: [
          {
            label: 'Vehicles',
            data: [25, 10, 85, 60, 90, 75, 30],
            borderColor: '#6366F1',
            backgroundColor: 'rgba(99, 102, 241, 0.15)',
            fill: true,
            tension: 0.4
          },
          {
            label: 'Average Speed',
            data: [70, 75, 35, 45, 25, 40, 65],
            borderColor: '#3B82F6',
            borderDash: [5, 5],
            tension: 0.4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: '#1F2937' }, ticks: { color: '#9CA3AF' } },
          y: { grid: { color: '#1F2937' }, ticks: { color: '#9CA3AF' } }
        }
      }
    });
  }

  // 6. Analytics Vehicle Distribution Donut
  const elAnalyticsDist = document.getElementById('analyticsDistChart');
  if (elAnalyticsDist) {
    new Chart(elAnalyticsDist.getContext('2d'), {
      type: 'doughnut',
      data: {
        datasets: [{
          data: [62, 25, 8, 5],
          backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#6366F1'],
          borderWidth: 0,
          cutout: '70%'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  }
});