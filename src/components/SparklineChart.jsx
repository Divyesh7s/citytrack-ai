import React from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, 
  CategoryScale, 
  LinearScale,
  PointElement, 
  LineElement, 
  Tooltip, 
  Filler,
  Legend
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler, Legend);

export default function SparklineChart({ data = [10, 20, 15, 30], borderColor = '#3B82F6', bgColor = 'rgba(59, 130, 246, 0.1)' }) {
  const chartData = {
    labels: data.map((_, i) => i.toString()),
    datasets: [{
      data: data,
      borderColor: borderColor,
      backgroundColor: bgColor,
      fill: true,
      tension: 0.4,
      pointRadius: 0,
      borderWidth: 2
    }]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { x: { display: false }, y: { display: false } }
  };

  return <Line data={chartData} options={options} />;
}