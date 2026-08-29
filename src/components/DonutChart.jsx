import React from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function DonutChart({ distribution }) {
  const labels = distribution?.labels?.length
    ? distribution.labels
    : ['Cars', 'Bikes', 'Trucks', 'Buses'];
  const values = distribution?.percentages?.length
    ? distribution.percentages
    : [62, 25, 8, 5];
  const chartData = {
    labels,
    datasets: [{
      data: values,
      backgroundColor: ['#0D9488', '#0284C7', '#D97706', '#4F46E5'],
      borderWidth: 2,
      borderColor: '#FFFFFF',
      cutout: '72%'
    }]
  };

  return <Doughnut data={chartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />;
}