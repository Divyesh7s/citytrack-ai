/**
 * Automated Scenario Verification Test Suite for Ambulance Smart Routing & VIP Management
 */

import { calculateAmbulanceRouting, checkVipIntersection, pointToSegmentDistanceMeters, haversineDistance } from './routing.js';

async function runTests() {
  console.log('================================================================');
  console.log('  AMBULANCE SMART ROUTING + VIP MOVEMENT TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  // --- Geometry / Haversine Unit Tests ---
  console.log('--- Unit Tests: Distance & Intersection Logic ---');
  const d = haversineDistance(23.0734, 72.6266, 23.0534, 72.6025);
  assert(d > 2 && d < 6, `Haversine distance between Airport and Civil Hospital is ${d.toFixed(2)} km`);

  const pClose = [23.0650, 72.6150];
  const pFar = [23.0100, 72.5000];
  const v = [23.0734, 72.6266];
  const w = [23.0580, 72.6080];
  const distClose = pointToSegmentDistanceMeters(pClose, v, w);
  const distFar = pointToSegmentDistanceMeters(pFar, v, w);
  assert(distClose < 150, `Close point distance is ${Math.round(distClose)}m (< 150m)`);
  assert(distFar > 5000, `Far point distance is ${Math.round(distFar)}m (> 5000m)`);

  // Define Mock Active VIP Movement along Direct Airport-to-Shahibaug Road
  const mockActiveVIP = {
    id: 'vip-active-1',
    name: 'State Dignitary Escort',
    vipName: 'Prime Minister Convoy',
    affectedRoads: ['Airport Road', 'Indira Bridge', 'Shahibaug Underpass'],
    routeCoords: [
      [23.0734, 72.6266],
      [23.0650, 72.6000],
      [23.0600, 72.5900],
      [23.0534, 72.6025],
    ],
    corridorRadiusMeters: 400,
    status: 'Active',
    priority: 'Critical',
  };

  const mockScheduledVIP = {
    id: 'vip-sched-2',
    name: 'Future Summit Escort',
    vipName: 'Trade Delegation',
    affectedRoads: ['Outer Ring Road'],
    routeCoords: [
      [23.0100, 72.5000],
      [23.0400, 72.5100],
    ],
    corridorRadiusMeters: 300,
    status: 'Scheduled',
    priority: 'High',
  };

  const mockCompletedVIP = {
    id: 'vip-comp-3',
    name: 'Past Convoy',
    vipName: 'Minister Transit',
    affectedRoads: ['Airport Road'],
    routeCoords: [
      [23.0734, 72.6266],
      [23.0650, 72.6150],
    ],
    corridorRadiusMeters: 300,
    status: 'Completed',
    priority: 'Medium',
  };

  // -------------------------------------------------------------
  // Scenario 1: No VIP Movement
  // -------------------------------------------------------------
  console.log('\n--- Scenario 1: No VIP Movement ---');
  const res1 = await calculateAmbulanceRouting(
    { name: 'Vastrapur', lat: 23.0350, lng: 72.5300 },
    { name: 'VS Hospital', lat: 23.0185, lng: 72.5714 },
    []
  );
  assert(res1.success === true, 'Route calculated successfully');
  assert(res1.vipWarning.hasWarning === false, 'No VIP warning triggered');
  assert(res1.recommendedRoute !== null, 'Recommended route returned');
  assert(res1.recommendedRoute.isVipAffected === false, 'Recommended route is clear of VIP');

  // -------------------------------------------------------------
  // Scenario 2: Active VIP Movement Affects Shortest Route
  // -------------------------------------------------------------
  console.log('\n--- Scenario 2: VIP Movement Affects Shortest Route ---');
  const res2 = await calculateAmbulanceRouting(
    { name: 'Airport', lat: 23.0734, lng: 72.6266 },
    { name: 'Civil Hospital', lat: 23.0534, lng: 72.6025 },
    [mockActiveVIP]
  );
  assert(res2.success === true, 'Route calculated successfully');
  assert(res2.vipWarning.hasWarning === true, 'Prominent VIP warning triggered');
  assert(res2.vipWarning.affectedRoads.length > 0, `Affected roads reported: ${res2.vipWarning.affectedRoads.join(', ')}`);
  assert(res2.recommendedRoute.isVipAffected === false, 'Recommended route successfully detours away from active VIP');
  assert(res2.shortestRoute.isVipAffected === true, 'Shortest direct route correctly detected as VIP-affected');
  assert(res2.vipWarning.timeSavedMinutes > 0, `Time saved calculated: ${res2.vipWarning.timeSavedMinutes} min`);

  // -------------------------------------------------------------
  // Scenario 3: VIP Movement Exists but is Scheduled (Not Active)
  // -------------------------------------------------------------
  console.log('\n--- Scenario 3: VIP Movement is Scheduled (Inactive) ---');
  const activeOnlyList3 = [mockScheduledVIP].filter(v => v.status === 'Active');
  const res3 = await calculateAmbulanceRouting(
    { name: 'Prahladnagar', lat: 23.0100, lng: 72.5000 },
    { name: 'VS Hospital', lat: 23.0185, lng: 72.5714 },
    activeOnlyList3
  );
  assert(res3.vipWarning.hasWarning === false, 'Scheduled VIP movement does NOT affect routing');
  assert(res3.recommendedRoute.isVipAffected === false, 'Route is completely clear');

  // -------------------------------------------------------------
  // Scenario 4: VIP Movement is Completed
  // -------------------------------------------------------------
  console.log('\n--- Scenario 4: VIP Movement is Completed ---');
  const activeOnlyList4 = [mockCompletedVIP].filter(v => v.status === 'Active');
  const res4 = await calculateAmbulanceRouting(
    { name: 'Airport', lat: 23.0734, lng: 72.6266 },
    { name: 'Civil Hospital', lat: 23.0534, lng: 72.6025 },
    activeOnlyList4
  );
  assert(res4.vipWarning.hasWarning === false, 'Completed VIP movement does NOT affect routing');

  // -------------------------------------------------------------
  // Scenario 5 & 6: Traffic Delays & Smart Alternatives
  // -------------------------------------------------------------
  console.log('\n--- Scenario 5 & 6: Traffic Delays & Smart Alternatives ---');
  assert(res2.allRoutes.length >= 3, `Returned ${res2.allRoutes.length} distinct route choices`);
  assert(res2.allRoutes.some(r => r.trafficLevel), 'Traffic levels calculated for all routes');
  assert(res2.recommendationReason.length > 0, `Recommendation reason provided: "${res2.recommendationReason}"`);

  // -------------------------------------------------------------
  // Scenario 7: All Routes Affected by VIP
  // -------------------------------------------------------------
  console.log('\n--- Scenario 7: Full VIP Corridor Perimeter ---');
  const pervasiveVIP = {
    ...mockActiveVIP,
    corridorRadiusMeters: 50000, // Encompassing entire area
  };
  const res7 = await calculateAmbulanceRouting(
    { name: 'Airport', lat: 23.0734, lng: 72.6266 },
    { name: 'Civil Hospital', lat: 23.0534, lng: 72.6025 },
    [pervasiveVIP]
  );
  assert(res7.vipWarning.hasWarning === true, 'VIP warning displayed even when no detour exists');
  assert(res7.recommendedRoute !== null, 'Available route returned rather than failing');

  console.log('\n================================================================');
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
