'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';

type BuffType = 'timber' | 'grain' | 'herb' | 'gather' | 'building' | 'training' | 'research';

interface CityTile {
  id: string;
  lv: 1 | 2 | 3 | 4 | 5 | 6;
  buff: BuffType;
  val: string;
  cx: number;
  cy: number;
  points: string;
  adj: string[];
}

interface Alliance {
  rank: number;
  tag: string;
  name: string;
  color: string;
}

interface Assignment {
  rank: number;
  locked: boolean;
}

type QuotaRow = Record<1 | 2 | 3 | 4 | 5 | 6, number>;

const MAX_CITIES_PER_ALLIANCE = 6;

const LEVEL_COLORS: Record<number, string> = {
  1: '#248248',
  2: '#e0a624',
  3: '#c95814',
  4: '#68288a',
  5: '#1769d6',
  6: '#c72828',
};

const BUFF_META: Record<BuffType, { label: string; icon: string }> = {
  timber:   { label: 'Timber Output',    icon: '🪵' },
  grain:    { label: 'Grain Output',     icon: '🌾' },
  herb:     { label: 'Herb Output',      icon: '🌿' },
  gather:   { label: 'Grain Gather Spd', icon: '⚡' },
  building: { label: 'Building Spd',     icon: '🔨' },
  training: { label: 'Training Spd',     icon: '⚔️' },
  research: { label: 'Research Spd',     icon: '📜' },
};

// ============================================================================
// EXACT TRACED POLYGONS & ADJACENCIES FOR ALL 86 IN-GAME CITIES
// Inventory: Lv.6 = 3 | Lv.5 = 4 | Lv.4 = 7 | Lv.3 = 12 | Lv.2 = 22 | Lv.1 = 38
// ============================================================================
const REALM_CITIES: CityTile[] = [
  { id: 'C01', lv: 1, buff: 'timber', val: '5', cx: 49.5, cy: 54.2, points: '4.0,4.2 4.0,104.2 95.4,104.2 95.4,4.2', adj: ['C02', 'C11'] },
  { id: 'C02', lv: 1, buff: 'grain', val: '5', cx: 145.4, cy: 56.8, points: '101.4,4.2 101.4,115.2 164.8,115.2 167.3,96.4 193.8,95.9 193.8,4.2', adj: ['C01', 'C03', 'C11', 'C12'] },
  { id: 'C03', lv: 1, buff: 'timber', val: '5', cx: 266.7, cy: 42.2, points: '199.3,4.7 199.3,70.9 263.2,70.9 268.2,75.0 268.2,90.2 326.2,90.2 326.2,4.2', adj: ['C02', 'C04', 'C12', 'C13'] },
  { id: 'C04', lv: 2, buff: 'gather', val: '5', cx: 396.6, cy: 50.6, points: '331.7,4.2 332.2,90.2 400.6,90.2 404.6,93.8 404.6,113.1 451.6,113.1 451.6,20.8 455.6,17.2 480.5,17.2 480.5,3.6', adj: ['C03', 'C08', 'C13', 'C17'] },
  { id: 'C05', lv: 1, buff: 'grain', val: '5', cx: 661.4, cy: 45.9, points: '579.9,4.2 579.9,69.3 682.3,69.3 686.8,74.5 686.8,119.3 725.8,119.3 725.8,4.2', adj: ['C06', 'C08', 'C14', 'C20'] },
  { id: 'C06', lv: 1, buff: 'timber', val: '5', cx: 776.3, cy: 44.8, points: '731.8,4.2 731.8,70.9 798.7,70.9 802.7,66.7 802.7,37.5 858.2,37.5 858.2,4.2', adj: ['C05', 'C07', 'C09', 'C20'] },
  { id: 'C07', lv: 1, buff: 'grain', val: '5', cx: 906.6, cy: 32.3, points: '863.6,4.2 863.6,82.9 917.1,82.9 917.1,26.6 921.1,22.9 945.1,22.9 945.1,4.2', adj: ['C06', 'C09', 'C10', 'C15'] },
  { id: 'C08', lv: 1, buff: 'grain', val: '5', cx: 513.5, cy: 58.4, points: '485.0,4.2 485.0,22.4 456.6,22.4 456.6,113.1 553.0,113.1 556.5,108.9 556.5,87.5 560.5,83.9 573.9,83.9 573.9,4.2', adj: ['C04', 'C05', 'C14', 'C17', 'C18'] },
  { id: 'C09', lv: 2, buff: 'herb', val: '5', cx: 815.7, cy: 106.8, points: '808.2,43.2 808.2,71.9 804.7,76.1 776.3,76.1 776.3,136.5 809.2,136.5 812.7,140.2 812.7,160.0 858.2,160.0 858.2,43.2', adj: ['C06', 'C07', 'C15', 'C20'] },
  { id: 'C10', lv: 1, buff: 'timber', val: '5', cx: 985.5, cy: 63.1, points: '951.1,4.2 951.1,123.5 1019.0,123.5 1019.0,4.2', adj: ['C07', 'C15', 'C21'] },
  { id: 'C11', lv: 1, buff: 'grain', val: '5', cx: 70.9, cy: 155.3, points: '4.0,109.4 4.0,196.4 61.9,196.4 66.4,200.6 66.4,225.1 131.9,225.1 131.9,185.5 135.4,181.3 158.8,181.3 158.8,120.4 99.4,120.4 95.9,109.4', adj: ['C01', 'C02', 'C12', 'C16', 'C25'] },
  { id: 'C12', lv: 2, buff: 'gather', val: '5', cx: 220.8, cy: 138.6, points: '170.8,101.6 170.8,118.8 164.8,121.9 164.8,181.3 196.3,181.3 199.3,185.0 199.3,205.3 257.2,205.3 257.2,76.1 197.8,76.1 196.8,101.6', adj: ['C02', 'C03', 'C11', 'C13', 'C16', 'C22'] },
  { id: 'C13', lv: 1, buff: 'timber', val: '5', cx: 335.7, cy: 138.1, points: '262.2,95.9 262.2,184.5 365.1,184.5 368.6,180.3 368.6,122.5 372.6,118.8 398.6,118.8 398.6,95.9', adj: ['C03', 'C04', 'C12', 'C17', 'C22'] },
  { id: 'C14', lv: 2, buff: 'gather', val: '5', cx: 621.9, cy: 120.9, points: '561.5,89.6 561.5,114.6 557.5,118.3 534.0,118.3 534.0,152.7 596.9,152.7 600.4,156.8 600.4,173.0 680.3,173.0 680.3,74.5 578.4,74.5 574.4,89.6', adj: ['C05', 'C08', 'C18', 'C19', 'C20'] },
  { id: 'C15', lv: 2, buff: 'herb', val: '5', cx: 896.1, cy: 144.3, points: '922.6,28.7 922.6,84.4 918.6,88.6 863.6,88.6 863.6,160.0 874.6,160.0 878.1,163.6 878.1,197.5 928.6,197.5 928.6,155.3 932.1,151.1 954.6,151.1 954.6,129.2 945.1,125.1 945.1,28.7', adj: ['C07', 'C09', 'C10', 'C20', 'C21', 'C24'] },
  { id: 'C16', lv: 1, buff: 'grain', val: '5', cx: 140.4, cy: 226.1, points: '137.4,186.5 137.4,225.6 133.9,229.8 66.4,229.8 66.4,274.1 193.8,274.1 193.8,186.5', adj: ['C11', 'C12', 'C22', 'C25', 'C26'] },
  { id: 'C17', lv: 2, buff: 'herb', val: '10', cx: 437.6, cy: 195.9, points: '374.1,123.5 374.1,185.0 370.1,189.1 353.6,189.1 353.6,259.5 415.6,259.5 419.1,255.8 419.1,231.9 478.0,231.9 478.0,192.3 451.6,189.1 451.6,118.3 403.6,118.3 399.6,123.5', adj: ['C04', 'C08', 'C13', 'C18', 'C22', 'C23', 'C28'] },
  { id: 'C18', lv: 2, buff: 'herb', val: '5', cx: 530.0, cy: 173.0, points: '456.6,118.3 456.6,186.5 524.5,186.5 528.0,190.7 528.0,213.6 556.5,213.6 556.5,180.3 560.5,176.1 594.9,176.1 594.9,157.9 528.0,157.9 528.0,118.3', adj: ['C08', 'C14', 'C17', 'C19', 'C28'] },
  { id: 'C19', lv: 3, buff: 'herb', val: '10', cx: 637.4, cy: 220.4, points: '562.0,178.2 562.0,213.6 557.5,218.8 543.5,218.8 543.5,244.4 580.9,244.4 584.9,248.0 584.9,282.4 646.9,282.4 646.9,242.8 650.9,239.2 680.3,239.2 680.3,178.2', adj: ['C14', 'C18', 'C20', 'C28', 'C29'] },
  { id: 'C20', lv: 2, buff: 'gather', val: '5', cx: 757.8, cy: 199.6, points: '731.8,76.1 731.8,119.8 727.8,123.5 686.8,123.5 686.8,238.1 734.8,238.1 738.3,241.8 738.3,261.0 785.2,261.0 785.2,203.2 789.2,199.6 872.6,199.6 872.6,164.6 806.7,164.6 806.7,141.7 770.8,141.7 770.8,76.1', adj: ['C05', 'C06', 'C09', 'C14', 'C15', 'C19', 'C24', 'C29', 'C30'] },
  { id: 'C21', lv: 1, buff: 'grain', val: '5', cx: 985.5, cy: 179.8, points: '960.1,129.2 960.1,152.7 956.1,156.3 934.1,156.3 934.1,197.5 928.6,202.7 922.6,202.7 922.6,232.4 1019.0,232.4 1019.0,129.2', adj: ['C10', 'C15', 'C24', 'C32'] },
  { id: 'C22', lv: 1, buff: 'timber', val: '5', cx: 291.2, cy: 230.8, points: '199.3,189.7 199.3,273.6 347.7,273.6 347.7,189.7 262.2,189.7 259.2,209.5 199.3,209.5', adj: ['C12', 'C13', 'C16', 'C17', 'C23', 'C26', 'C27'] },
  { id: 'C23', lv: 3, buff: 'timber', val: '10%', cx: 426.6, cy: 279.3, points: '425.1,237.6 425.1,260.0 421.1,263.6 353.6,263.6 353.6,289.2 385.1,289.2 389.1,292.8 389.1,316.3 478.0,316.3 478.0,237.6', adj: ['C17', 'C22', 'C27', 'C28', 'C35'] },
  { id: 'C24', lv: 1, buff: 'timber', val: '5', cx: 884.1, cy: 239.2, points: '790.7,204.3 790.7,260.0 785.2,265.2 775.8,265.2 775.8,292.8 898.6,292.8 898.6,271.5 902.6,267.8 923.1,267.8 923.1,237.1 916.6,234.0 916.6,204.3', adj: ['C15', 'C20', 'C21', 'C30', 'C31', 'C32'] },
  { id: 'C25', lv: 1, buff: 'timber', val: '5', cx: 45.0, cy: 310.5, points: '4.0,201.7 4.0,420.0 54.4,420.0 54.4,347.0 58.4,343.4 95.4,343.4 95.4,279.3 61.4,279.3 61.4,201.7', adj: ['C11', 'C16', 'C26', 'C33', 'C41'] },
  { id: 'C26', lv: 2, buff: 'herb', val: '5', cx: 183.8, cy: 310.0, points: '101.4,279.3 101.4,342.9 170.8,342.9 170.8,365.3 185.8,365.3 189.3,361.1 189.3,332.9 193.3,329.3 257.2,329.3 257.2,279.3', adj: ['C16', 'C22', 'C25', 'C27', 'C33', 'C34'] },
  { id: 'C27', lv: 3, buff: 'herb', val: '10%', cx: 332.2, cy: 306.4, points: '262.7,279.3 262.7,328.8 257.2,334.0 245.3,334.0 245.3,353.3 383.1,353.3 383.1,293.9 348.2,293.9 348.2,279.3', adj: ['C22', 'C23', 'C26', 'C34', 'C35'] },
  { id: 'C28', lv: 4, buff: 'gather', val: '15', cx: 535.5, cy: 291.8, points: '483.5,191.8 483.5,317.8 478.0,321.0 434.1,321.0 434.1,347.0 537.5,347.0 541.5,351.2 541.5,375.7 579.9,375.7 579.9,248.6 537.5,248.6 537.5,218.8 522.5,218.8 522.5,191.8', adj: ['C17', 'C18', 'C19', 'C23', 'C29', 'C35', 'C36'] },
  { id: 'C29', lv: 5, buff: 'gather', val: '15', cx: 692.3, cy: 302.7, points: '651.9,244.4 651.9,283.5 646.9,287.6 584.9,287.6 584.9,348.6 629.4,348.6 632.9,352.2 632.9,375.7 732.3,375.7 732.3,244.4', adj: ['C19', 'C20', 'C28', 'C30', 'C36', 'C37'] },
  { id: 'C30', lv: 3, buff: 'grain', val: '10%', cx: 796.2, cy: 306.9, points: '738.3,266.3 738.3,347.0 822.2,347.0 826.2,343.4 826.2,324.6 829.7,321.0 854.1,321.0 854.1,298.0 770.8,298.0 770.8,266.3', adj: ['C20', 'C24', 'C29', 'C31', 'C37', 'C39'] },
  { id: 'C31', lv: 2, buff: 'gather', val: '10', cx: 908.6, cy: 328.3, points: '904.1,273.0 904.1,293.9 898.6,298.0 859.6,298.0 859.6,321.5 854.1,325.7 831.7,325.7 831.7,351.2 872.6,351.2 876.6,354.8 876.6,375.7 954.6,375.7 954.6,273.0', adj: ['C24', 'C30', 'C32', 'C37', 'C39', 'C40'] },
  { id: 'C32', lv: 1, buff: 'grain', val: '5', cx: 995.5, cy: 311.1, points: '928.6,237.6 928.6,267.8 960.1,267.8 960.1,375.7 972.0,375.7 976.0,379.3 976.0,384.5 1019.0,384.5 1019.0,237.6', adj: ['C21', 'C24', 'C31', 'C40'] },
  { id: 'C33', lv: 1, buff: 'grain', val: '5', cx: 125.9, cy: 371.0, points: '60.4,348.6 60.4,424.1 164.8,424.1 164.8,348.6', adj: ['C25', 'C26', 'C34', 'C41', 'C42'] },
  { id: 'C34', lv: 3, buff: 'timber', val: '10%', cx: 257.2, cy: 372.6, points: '193.8,334.0 193.8,365.8 189.3,370.5 170.8,370.5 170.8,424.1 267.7,424.1 267.7,396.5 271.7,392.4 333.2,392.4 333.2,358.5 240.3,358.5 239.8,334.0', adj: ['C26', 'C27', 'C33', 'C35', 'C38', 'C42'] },
  { id: 'C35', lv: 5, buff: 'herb', val: '15', cx: 392.1, cy: 362.7, points: '388.6,321.5 388.6,353.3 383.1,358.5 338.7,358.5 338.7,392.9 333.2,396.5 310.7,396.5 310.7,425.2 387.1,425.2 387.1,401.7 391.1,397.6 454.0,397.6 454.0,352.2 428.6,352.2 428.6,321.5', adj: ['C23', 'C27', 'C28', 'C34', 'C36', 'C38', 'C43'] },
  { id: 'C36', lv: 6, buff: 'training', val: '20', cx: 594.9, cy: 383.0, points: '459.5,352.2 459.5,375.7 535.0,375.7 567.9,393.9 567.9,465.3 630.9,465.3 630.9,390.3 626.9,386.6 626.9,353.3 584.9,353.3 584.9,375.7 579.9,380.4 536.0,380.4 536.0,352.2', adj: ['C28', 'C29', 'C35', 'C37', 'C43', 'C44', 'C50'] },
  { id: 'C37', lv: 4, buff: 'gather', val: '15', cx: 749.8, cy: 394.4, points: '738.3,352.2 738.3,375.7 732.3,380.4 632.9,380.4 632.9,385.1 636.4,389.2 636.4,458.5 764.8,458.5 764.8,434.0 768.8,429.9 798.7,429.9 798.7,352.2', adj: ['C29', 'C30', 'C31', 'C36', 'C39', 'C44'] },
  { id: 'C38', lv: 4, buff: 'herb', val: '15%', cx: 323.2, cy: 445.0, points: '273.2,397.6 273.2,425.2 267.7,429.4 252.2,429.4 252.2,469.5 314.2,469.5 318.2,473.1 318.2,491.9 387.1,491.9 387.1,430.4 305.2,430.4 305.2,397.6', adj: ['C34', 'C35', 'C42', 'C43', 'C48', 'C49'] },
  { id: 'C39', lv: 3, buff: 'grain', val: '10%', cx: 873.6, cy: 407.5, points: '804.2,356.9 804.2,429.9 798.7,435.1 770.3,435.1 770.3,458.5 764.8,463.7 746.3,463.7 746.3,469.5 894.1,469.5 894.1,380.4 871.1,380.4 871.1,356.9', adj: ['C30', 'C31', 'C37', 'C40', 'C44', 'C45'] },
  { id: 'C40', lv: 1, buff: 'timber', val: '5', cx: 980.0, cy: 418.9, points: '960.1,380.4 960.1,385.1 899.6,385.1 899.6,443.9 928.6,443.9 932.6,447.6 932.6,464.8 1019.0,464.8 1019.0,390.3 971.0,390.3 971.0,380.4', adj: ['C31', 'C32', 'C39', 'C45', 'C52'] },
  { id: 'C41', lv: 1, buff: 'grain', val: '5', cx: 59.4, cy: 459.6, points: '4.0,425.2 4.0,515.8 75.9,515.8 75.9,510.1 95.4,510.1 95.4,429.4 54.4,429.4 54.4,425.2', adj: ['C25', 'C33', 'C42', 'C46', 'C47'] },
  { id: 'C42', lv: 2, buff: 'herb', val: '5', cx: 174.8, cy: 458.5, points: '101.4,429.4 101.4,515.8 202.8,515.8 202.8,469.5 206.3,465.3 246.8,465.3 246.8,429.4', adj: ['C33', 'C34', 'C38', 'C41', 'C47', 'C48'] },
  { id: 'C43', lv: 6, buff: 'building', val: '20', cx: 431.1, cy: 465.3, points: '392.6,402.8 392.6,491.9 387.1,497.1 380.6,497.1 380.6,554.4 454.0,554.4 454.0,523.7 424.6,506.0 424.6,423.6 454.0,407.5 454.0,402.8', adj: ['C35', 'C36', 'C38', 'C49', 'C50', 'C55', 'C56'] },
  { id: 'C44', lv: 5, buff: 'grain', val: '20', cx: 729.3, cy: 497.6, points: '636.4,463.7 636.4,469.5 604.9,469.5 604.9,538.8 680.3,538.8 680.3,521.1 684.3,516.9 777.2,516.9 777.2,474.7 740.8,474.7 740.8,463.7', adj: ['C36', 'C37', 'C39', 'C45', 'C50', 'C51', 'C57'] },
  { id: 'C45', lv: 3, buff: 'herb', val: '10%', cx: 903.6, cy: 480.4, points: '899.6,449.2 899.6,469.5 894.1,474.7 783.2,474.7 783.2,512.2 851.1,512.2 855.1,515.8 855.1,536.2 926.6,536.2 926.6,449.2', adj: ['C39', 'C40', 'C44', 'C51', 'C52'] },
  { id: 'C46', lv: 1, buff: 'timber', val: '5', cx: 36.5, cy: 564.8, points: '4.0,521.1 4.0,636.7 28.0,636.7 28.0,590.4 31.5,586.2 69.9,586.2 69.9,521.1', adj: ['C41', 'C47', 'C53', 'C64'] },
  { id: 'C47', lv: 1, buff: 'grain', val: '5', cx: 138.4, cy: 547.1, points: '75.9,515.8 75.9,586.2 202.8,586.2 202.8,521.1 101.4,521.1 95.4,515.8', adj: ['C41', 'C42', 'C46', 'C48', 'C53'] },
  { id: 'C48', lv: 3, buff: 'timber', val: '10%', cx: 241.8, cy: 521.6, points: '208.3,470.5 208.3,585.7 246.8,585.7 246.8,546.1 250.7,542.4 275.2,542.4 275.2,474.7 246.8,474.7 246.8,470.5', adj: ['C38', 'C42', 'C47', 'C49', 'C53', 'C54'] },
  { id: 'C49', lv: 4, buff: 'gather', val: '15%', cx: 343.2, cy: 517.4, points: '280.7,474.7 280.7,541.4 328.2,541.4 331.7,545.6 331.7,572.6 375.1,572.6 375.1,497.1 312.7,497.1 312.7,474.7', adj: ['C38', 'C43', 'C48', 'C54', 'C55'] },
  { id: 'C50', lv: 6, buff: 'research', val: '20', cx: 586.4, cy: 549.7, points: '567.9,470.5 567.9,506.0 498.5,546.1 459.5,523.7 459.5,595.1 564.4,595.1 567.9,598.7 567.9,621.6 629.9,621.6 629.9,589.3 633.9,585.7 645.9,585.7 645.9,544.0 598.9,544.0 598.9,470.5', adj: ['C36', 'C43', 'C44', 'C56', 'C57', 'C60'] },
  { id: 'C51', lv: 2, buff: 'gather', val: '5', cx: 888.1, cy: 563.3, points: '783.2,516.9 783.2,566.9 822.2,566.9 826.2,570.6 826.2,616.4 912.6,616.4 912.6,593.5 916.6,589.9 928.6,589.9 928.6,541.4 849.6,541.4 849.6,516.9', adj: ['C44', 'C45', 'C52', 'C57', 'C61', 'C62'] },
  { id: 'C52', lv: 1, buff: 'timber', val: '5', cx: 988.0, cy: 551.3, points: '932.6,470.0 932.6,541.4 928.6,546.1 934.1,546.1 934.1,589.9 918.6,595.1 918.6,626.3 1019.0,626.3 1019.0,470.0', adj: ['C40', 'C45', 'C51', 'C62', 'C63'] },
  { id: 'C53', lv: 2, buff: 'gather', val: '5', cx: 135.9, cy: 620.6, points: '33.5,591.4 33.5,672.2 126.4,672.2 129.9,668.5 129.9,650.8 242.8,650.8 242.8,591.4', adj: ['C46', 'C47', 'C48', 'C54', 'C64', 'C65'] },
  { id: 'C54', lv: 2, buff: 'herb', val: '5', cx: 286.2, cy: 600.8, points: '252.2,547.1 252.2,585.7 248.3,591.4 248.3,646.6 266.2,646.6 269.7,642.5 269.7,613.3 326.2,613.3 326.2,547.1', adj: ['C48', 'C49', 'C53', 'C55', 'C58', 'C65', 'C66'] },
  { id: 'C55', lv: 5, buff: 'timber', val: '20', cx: 410.1, cy: 588.3, points: '380.6,559.6 380.6,572.6 375.1,577.9 331.7,577.9 331.7,637.8 430.6,637.8 430.6,619.5 434.1,615.4 454.0,615.4 454.0,559.6', adj: ['C43', 'C49', 'C54', 'C56', 'C58', 'C59'] },
  { id: 'C56', lv: 4, buff: 'gather', val: '15%', cx: 506.0, cy: 626.3, points: '459.5,600.3 459.5,615.4 454.0,620.6 436.1,620.6 436.1,663.8 531.0,663.8 531.0,600.3', adj: ['C43', 'C50', 'C55', 'C59', 'C60', 'C67'] },
  { id: 'C57', lv: 4, buff: 'timber', val: '15%', cx: 760.3, cy: 574.7, points: '685.8,522.1 685.8,544.0 651.9,544.0 651.9,585.7 645.9,590.9 635.9,590.9 635.9,621.6 629.9,626.8 608.4,626.8 608.4,642.5 768.8,642.5 768.8,619.5 772.8,615.4 820.2,615.4 820.2,572.1 777.2,572.1 777.2,522.1', adj: ['C44', 'C50', 'C51', 'C60', 'C61'] },
  { id: 'C58', lv: 3, buff: 'timber', val: '10', cx: 343.2, cy: 676.9, points: '275.2,618.5 275.2,650.8 269.7,656.0 269.7,679.5 310.7,679.5 314.2,683.1 314.2,729.5 362.1,729.5 362.1,642.5 326.2,642.5 326.2,618.5', adj: ['C54', 'C55', 'C59', 'C66', 'C71'] },
  { id: 'C59', lv: 3, buff: 'herb', val: '10%', cx: 429.1, cy: 679.5, points: '368.1,642.5 368.1,711.8 461.5,711.8 461.5,669.0 430.6,669.0 430.6,642.5', adj: ['C55', 'C56', 'C58', 'C67', 'C71', 'C72'] },
  { id: 'C60', lv: 4, buff: 'grain', val: '15', cx: 607.4, cy: 649.8, points: '537.0,600.3 537.0,665.9 565.9,665.9 569.9,669.6 569.9,683.1 664.8,683.1 664.8,647.7 602.4,647.7 602.4,621.6 562.0,621.6 562.0,600.3', adj: ['C50', 'C56', 'C57', 'C61', 'C67', 'C68'] },
  { id: 'C61', lv: 3, buff: 'grain', val: '10%', cx: 772.3, cy: 636.2, points: '774.3,620.6 774.3,647.7 670.8,647.7 670.8,674.8 814.7,674.8 814.7,620.6', adj: ['C51', 'C57', 'C60', 'C62', 'C68', 'C69'] },
  { id: 'C62', lv: 2, buff: 'herb', val: '5', cx: 904.1, cy: 640.9, points: '820.2,621.6 820.2,664.9 918.6,664.9 918.6,621.6', adj: ['C51', 'C52', 'C61', 'C63', 'C69', 'C70'] },
  { id: 'C63', lv: 1, buff: 'grain', val: '5', cx: 993.0, cy: 661.2, points: '924.6,631.5 924.6,664.9 918.6,670.1 912.6,670.1 912.6,690.9 1019.0,690.9 1019.0,631.5', adj: ['C52', 'C62', 'C70', 'C76'] },
  { id: 'C64', lv: 1, buff: 'timber', val: '5', cx: 51.4, cy: 722.2, points: '4.0,641.9 4.0,803.0 54.4,803.0 54.4,782.1 58.4,778.0 95.4,778.0 95.4,677.4 28.0,677.4 28.0,641.9', adj: ['C46', 'C53', 'C65', 'C77', 'C78'] },
  { id: 'C65', lv: 1, buff: 'timber', val: '5', cx: 167.8, cy: 715.4, points: '135.4,656.0 135.4,672.2 129.9,677.4 101.4,677.4 101.4,778.0 218.8,778.0 218.8,656.0', adj: ['C53', 'C54', 'C64', 'C66', 'C78'] },
  { id: 'C66', lv: 2, buff: 'herb', val: '5', cx: 275.7, cy: 723.8, points: '224.8,656.0 224.8,782.1 267.7,782.1 267.7,764.9 271.7,760.8 320.2,760.8 320.2,734.7 308.2,734.7 308.2,684.7 264.2,684.7 264.2,656.0', adj: ['C54', 'C58', 'C65', 'C71', 'C78', 'C79'] },
  { id: 'C67', lv: 3, buff: 'grain', val: '5', cx: 545.5, cy: 712.3, points: '467.0,669.0 467.0,711.8 461.5,716.5 449.5,716.5 449.5,734.7 540.5,734.7 544.5,738.9 544.5,759.7 588.4,759.7 588.4,740.4 592.4,736.8 614.9,736.8 614.9,688.8 564.4,688.8 564.4,669.0', adj: ['C56', 'C59', 'C60', 'C68', 'C72', 'C73'] },
  { id: 'C68', lv: 2, buff: 'gather', val: '5', cx: 663.3, cy: 709.7, points: '620.4,688.8 620.4,741.5 614.9,742.0 594.4,742.0 594.4,759.7 694.8,759.7 694.8,738.9 698.8,734.7 732.3,734.7 732.3,680.0 664.8,680.0 664.8,688.8', adj: ['C60', 'C61', 'C67', 'C69', 'C73', 'C74'] },
  { id: 'C69', lv: 2, buff: 'herb', val: '5', cx: 782.2, cy: 704.5, points: '738.3,680.0 738.3,734.7 826.2,734.7 826.2,680.0', adj: ['C61', 'C62', 'C68', 'C70', 'C74'] },
  { id: 'C70', lv: 1, buff: 'grain', val: '5', cx: 895.6, cy: 711.3, points: '831.7,670.1 831.7,741.5 858.2,741.5 862.1,745.1 862.1,763.9 945.1,763.9 945.1,696.2 906.6,696.2 906.6,670.1', adj: ['C62', 'C63', 'C69', 'C74', 'C75', 'C76'] },
  { id: 'C71', lv: 2, buff: 'herb', val: '5', cx: 406.6, cy: 774.8, points: '368.1,716.5 368.1,734.7 326.2,734.7 326.2,765.5 320.2,766.0 309.7,766.0 309.7,797.8 400.6,797.8 404.6,801.4 404.6,831.1 436.1,831.1 436.1,825.9 440.1,821.7 464.5,821.7 464.5,740.4 443.6,740.4 443.6,716.5', adj: ['C58', 'C59', 'C66', 'C72', 'C79', 'C80', 'C83'] },
  { id: 'C72', lv: 1, buff: 'timber', val: '5', cx: 509.5, cy: 775.4, points: '470.5,740.4 470.5,821.7 528.5,821.7 528.5,786.3 532.5,782.1 564.4,782.1 564.4,764.9 538.5,764.9 538.5,740.4', adj: ['C59', 'C67', 'C71', 'C73', 'C80', 'C83', 'C84'] },
  { id: 'C73', lv: 1, buff: 'grain', val: '5', cx: 623.9, cy: 799.3, points: '570.4,764.9 570.4,787.3 534.0,787.3 534.0,831.1 651.9,831.1 651.9,814.9 655.9,810.8 688.8,810.8 688.8,764.9', adj: ['C67', 'C68', 'C72', 'C74', 'C83', 'C84', 'C85'] },
  { id: 'C74', lv: 2, buff: 'gather', val: '5', cx: 760.3, cy: 775.9, points: '700.8,740.4 700.8,764.9 694.8,769.1 694.8,815.5 657.9,815.5 657.9,831.1 768.8,831.1 768.8,814.9 772.8,810.8 814.7,810.8 814.7,773.8 818.7,769.6 856.1,769.6 856.1,746.7 826.2,746.7 826.2,740.4', adj: ['C68', 'C69', 'C70', 'C73', 'C75', 'C85'] },
  { id: 'C75', lv: 2, buff: 'gather', val: '5', cx: 867.6, cy: 799.3, points: '820.2,774.8 820.2,815.5 814.7,816.0 774.3,816.0 774.3,831.1 934.1,831.1 934.1,769.1 862.1,769.1 862.1,774.8', adj: ['C70', 'C74', 'C76', 'C81', 'C85', 'C86'] },
  { id: 'C76', lv: 1, buff: 'grain', val: '5', cx: 981.5, cy: 747.7, points: '951.1,696.2 951.1,763.9 945.1,769.1 940.1,769.1 940.1,797.8 1019.0,797.8 1019.0,696.2', adj: ['C63', 'C70', 'C75', 'C81'] },
  { id: 'C77', lv: 1, buff: 'grain', val: '5', cx: 75.9, cy: 853.0, points: '60.4,783.2 60.4,803.0 54.4,808.2 4.0,808.2 4.0,896.8 158.8,896.8 158.8,844.2 101.4,844.2 95.4,839.5 95.4,783.2', adj: ['C64', 'C78', 'C82'] },
  { id: 'C78', lv: 2, buff: 'herb', val: '5', cx: 173.3, cy: 806.1, points: '101.4,783.2 101.4,839.0 158.8,839.0 164.8,844.2 164.8,872.3 207.8,872.3 207.8,787.3 267.7,787.3 267.7,783.2', adj: ['C64', 'C65', 'C66', 'C77', 'C79', 'C82'] },
  { id: 'C79', lv: 1, buff: 'grain', val: '5', cx: 294.2, cy: 811.3, points: '213.8,787.3 213.8,844.2 333.2,844.2 333.2,803.0 303.7,803.0 303.7,787.3', adj: ['C66', 'C71', 'C78', 'C80', 'C82'] },
  { id: 'C80', lv: 1, buff: 'grain', val: '5', cx: 388.1, cy: 857.7, points: '338.7,803.0 338.7,844.2 333.2,849.9 312.7,849.9 312.7,896.8 430.6,896.8 430.6,836.3 398.6,836.3 398.6,803.0', adj: ['C71', 'C72', 'C79', 'C82', 'C83'] },
  { id: 'C81', lv: 1, buff: 'timber', val: '5', cx: 988.0, cy: 839.0, points: '940.1,803.0 940.1,831.1 934.1,836.3 928.6,836.3 928.6,872.3 1019.0,872.3 1019.0,803.0', adj: ['C75', 'C76', 'C86'] },
  { id: 'C82', lv: 1, buff: 'timber', val: '5', cx: 246.8, cy: 871.3, points: '213.8,849.9 213.8,872.3 207.8,877.5 164.8,877.5 164.8,896.8 306.7,896.8 306.7,849.9', adj: ['C77', 'C78', 'C79', 'C80'] },
  { id: 'C83', lv: 1, buff: 'timber', val: '5', cx: 505.5, cy: 865.5, points: '442.1,826.9 442.1,836.3 436.1,836.3 436.1,896.8 556.5,896.8 556.5,836.3 470.5,836.3 470.5,826.9', adj: ['C71', 'C72', 'C73', 'C80', 'C84'] },
  { id: 'C84', lv: 1, buff: 'grain', val: '5', cx: 622.4, cy: 862.4, points: '562.0,836.3 562.0,896.8 669.8,896.8 669.8,836.3', adj: ['C72', 'C73', 'C83', 'C85'] },
  { id: 'C85', lv: 1, buff: 'timber', val: '5', cx: 747.3, cy: 863.4, points: '675.3,836.3 675.3,896.8 803.7,896.8 803.7,853.0 807.7,848.8 820.2,848.8 820.2,836.3', adj: ['C73', 'C74', 'C75', 'C84', 'C86'] },
  { id: 'C86', lv: 1, buff: 'grain', val: '5', cx: 888.1, cy: 864.5, points: '826.2,836.3 826.2,853.0 809.2,854.1 809.2,896.8 1019.0,896.8 1019.0,877.5 922.6,877.5 922.6,836.3', adj: ['C75', 'C81', 'C85'] },
];

const DEFAULT_COLORS = [
  '#f43f5e', '#38bdf8', '#c084fc', '#34d399', '#fb923c',
  '#facc15', '#f472b6', '#2dd4bf', '#a78bfa', '#fb7185',
  '#22d3ee', '#a3e635', '#e879f9', '#fdba74', '#60a5fa',
];

// Official Cities of Realm NAP Rankings Table (Ranks 1-13 = 6 cities, Ranks 14-15 = 4 cities, Total = 86)
const NAP_OFFICIAL_QUOTAS: QuotaRow[] = [
  { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 }, // Rank 1  (6)
  { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 }, // Rank 2  (6)
  { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 }, // Rank 3  (6)
  { 6: 0, 5: 1, 4: 0, 3: 2, 2: 3, 1: 0 }, // Rank 4  (6)
  { 6: 0, 5: 0, 4: 1, 3: 1, 2: 4, 1: 0 }, // Rank 5  (6)
  { 6: 0, 5: 0, 4: 0, 3: 2, 2: 3, 1: 1 }, // Rank 6  (6)
  { 6: 0, 5: 0, 4: 0, 3: 1, 2: 3, 1: 2 }, // Rank 7  (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 4, 1: 2 }, // Rank 8  (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 2, 1: 4 }, // Rank 9  (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 2, 1: 4 }, // Rank 10 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 1, 1: 5 }, // Rank 11 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 6 }, // Rank 12 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 6 }, // Rank 13 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 4 }, // Rank 14 (4)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 4 }, // Rank 15 (4)
];

function isClusterContiguous(
  tileIds: string[],
  adjMap: Record<string, Set<string>>
): boolean {
  if (tileIds.length <= 1) return true;
  const visited = new Set<string>([tileIds[0]]);
  const queue = [tileIds[0]];
  const allowed = new Set(tileIds);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = adjMap[curr];
    if (!neighbors) continue;
    neighbors.forEach((nId) => {
      if (allowed.has(nId) && !visited.has(nId)) {
        visited.add(nId);
        queue.push(nId);
      }
    });
  }

  return visited.size === tileIds.length;
}

export default function CityDistributorPage() {
  const [alliances, setAlliances] = useState<Alliance[]>(() =>
    Array.from({ length: 15 }, (_, i) => ({
      rank: i + 1,
      tag: i === 0 ? 'THC' : i === 1 ? 'OPS' : i === 2 ? 'NODC' : `R${i + 1}`,
      name:
        i === 0
          ? 'TheHollowCrown'
          : i === 1
          ? 'OLYMPUS'
          : i === 2
          ? 'NODC'
          : `Rank ${i + 1} Alliance`,
      color: DEFAULT_COLORS[i],
    }))
  );

  const [quotas, setQuotas] = useState<QuotaRow[]>(() =>
    NAP_OFFICIAL_QUOTAS.map((r) => ({ ...r }))
  );

  const [assignments, setAssignments] = useState<Record<string, Assignment>>({});
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Map layer toggles
  const [showTags, setShowTags] = useState(true);
  const [showIcons, setShowIcons] = useState(true);
  const [showVals, setShowVals] = useState(true);
  const [showIds, setShowIds] = useState(false);

  // Tile Inspector Modal
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [modalRank, setModalRank] = useState<number>(0);
  const [modalLocked, setModalLocked] = useState<boolean>(false);

  const triggerToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  // Adjacency lookup map
  const adjacencyMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    REALM_CITIES.forEach((c) => {
      map[c.id] = new Set(c.adj);
    });
    return map;
  }, []);

  // Available vs Requested inventory counts
  const inventoryStats = useMemo(() => {
    const avail: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    REALM_CITIES.forEach((t) => avail[t.lv]++);

    const req: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    quotas.forEach((q) => {
      ([1, 2, 3, 4, 5, 6] as const).forEach((lv) => {
        req[lv] += q[lv];
      });
    });

    return { avail, req };
  }, [quotas]);

  // Per-alliance assigned tile IDs & contiguity status
  const allianceStats = useMemo(() => {
    const byRank: Record<number, string[]> = {};
    for (let r = 1; r <= 15; r++) byRank[r] = [];
    Object.entries(assignments).forEach(([tileId, data]) => {
      if (byRank[data.rank]) byRank[data.rank].push(tileId);
    });

    const contiguous: Record<number, boolean> = {};
    for (let r = 1; r <= 15; r++) {
      contiguous[r] = isClusterContiguous(byRank[r], adjacencyMap);
    }
    return { byRank, contiguous };
  }, [assignments, adjacencyMap]);

  // Bulk Paste Top 15 parser
  const handleApplyBulk = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (!lines.length) {
      setBulkOpen(false);
      return;
    }

    setAlliances((prev) =>
      prev.map((item, idx) => {
        if (!lines[idx]) return item;
        const cleaned = lines[idx].replace(/^#?\d+[\.\)\-:\s]+/, '').trim();
        const tagMatch = cleaned.match(/^\[([^\]]+)\]\s*(.*)$/);
        if (tagMatch) {
          return {
            ...item,
            tag: tagMatch[1].slice(0, 6),
            name: tagMatch[2] || tagMatch[1],
          };
        }
        return {
          ...item,
          name: cleaned,
          tag:
            cleaned
              .replace(/[^A-Za-z0-9]/g, '')
              .slice(0, 4)
              .toUpperCase() || item.tag,
        };
      })
    );

    setBulkOpen(false);
    triggerToast('Top 15 alliance list updated');
  };

  // Presets
  const applyPreset = (type: 'napOfficial' | 'sixFlat' | 'zero') => {
    if (type === 'napOfficial') {
      setQuotas(NAP_OFFICIAL_QUOTAS.map((r) => ({ ...r })));
      triggerToast('Applied Official NAP Cities of Realm table (6/4 split)');
    } else if (type === 'sixFlat') {
      setQuotas(
        Array.from({ length: 15 }, (_, idx) => {
          if (idx < 3) return { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 };
          if (idx === 3) return { 6: 0, 5: 1, 4: 1, 3: 2, 2: 2, 1: 0 };
          if (idx < 8) return { 6: 0, 5: 0, 4: 0, 3: 1, 2: 4, 1: 1 };
          if (idx < 14) return { 6: 0, 5: 0, 4: 0, 3: 0, 2: 1, 1: 5 };
          return { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 2 };
        })
      );
      triggerToast('Applied 6-city cap distribution');
    } else {
      setQuotas(
        Array.from({ length: 15 }, () => ({ 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }))
      );
      triggerToast('Quotas cleared');
    }
  };

  // Adjacency-First Contiguous Cluster Auto-Distributor (enforces 6-city max per alliance)
  const handleAutoDistribute = () => {
    const nextAssignments: Record<string, Assignment> = {};
    const assignedByRank: CityTile[][] = Array.from({ length: 15 }, () => []);

    // 1. Preserve locked assignments (up to 6-city limit)
    Object.entries(assignments).forEach(([id, data]) => {
      if (!data.locked) return;
      const tile = REALM_CITIES.find((t) => t.id === id);
      if (tile && assignedByRank[data.rank - 1].length < MAX_CITIES_PER_ALLIANCE) {
        nextAssignments[id] = { ...data };
        assignedByRank[data.rank - 1].push(tile);
      }
    });

    // 2. Build remaining quotas capped at MAX_CITIES_PER_ALLIANCE (6) per alliance
    const rem = quotas.map((q, rIdx) => {
      const row = { ...q };
      assignedByRank[rIdx].forEach((t) => {
        if (row[t.lv] > 0) row[t.lv]--;
      });

      let allowedMore = Math.max(0, MAX_CITIES_PER_ALLIANCE - assignedByRank[rIdx].length);
      for (const lv of [6, 5, 4, 3, 2, 1] as const) {
        if (row[lv] > allowedMore) {
          row[lv] = allowedMore;
        }
        allowedMore -= row[lv];
      }
      return row;
    });

    const dist = (a: CityTile, b: CityTile) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
    const royalCenter = { x: 512.0, y: 466.4 };

    // 3. Assign from highest level (Lv 6) outward to lowest level (Lv 1)
    for (const lv of [6, 5, 4, 3, 2, 1] as const) {
      const pool = REALM_CITIES.filter((t) => t.lv === lv && !nextAssignments[t.id]);

      pool.sort((a, b) => {
        const angA = Math.atan2(a.cy - royalCenter.y, a.cx - royalCenter.x);
        const angB = Math.atan2(b.cy - royalCenter.y, b.cx - royalCenter.x);
        return angA - angB;
      });

      for (let r = 0; r < 15; r++) {
        while (
          rem[r][lv] > 0 &&
          pool.length > 0 &&
          assignedByRank[r].length < MAX_CITIES_PER_ALLIANCE
        ) {
          let chosenIdx = 0;
          const ownTiles = assignedByRank[r];

          if (ownTiles.length > 0) {
            const touchingIndices: number[] = [];
            pool.forEach((cand, idx) => {
              const touchesOwn = ownTiles.some((ot) => adjacencyMap[ot.id]?.has(cand.id));
              if (touchesOwn) touchingIndices.push(idx);
            });

            if (touchingIndices.length > 0) {
              const cx = ownTiles.reduce((s, t) => s + t.cx, 0) / ownTiles.length;
              const cy = ownTiles.reduce((s, t) => s + t.cy, 0) / ownTiles.length;

              let bestScore = Infinity;
              touchingIndices.forEach((idx) => {
                const cand = pool[idx];
                const dCentroid = Math.hypot(cand.cx - cx, cand.cy - cy);
                const touchCount = ownTiles.filter((ot) =>
                  adjacencyMap[ot.id]?.has(cand.id)
                ).length;
                const score = dCentroid - touchCount * 40;
                if (score < bestScore) {
                  bestScore = score;
                  chosenIdx = idx;
                }
              });
            } else {
              let bestDist = Infinity;
              pool.forEach((cand, idx) => {
                const minD = Math.min(...ownTiles.map((ot) => dist(cand, ot)));
                if (minD < bestDist) {
                  bestDist = minD;
                  chosenIdx = idx;
                }
              });
            }
          } else {
            const allSeeded = assignedByRank.flat();
            if (allSeeded.length > 0) {
              let bestSpread = -1;
              pool.forEach((cand, idx) => {
                const minOther = Math.min(...allSeeded.map((ot) => dist(cand, ot)));
                if (minOther > bestSpread) {
                  bestSpread = minOther;
                  chosenIdx = idx;
                }
              });
            }
          }

          const picked = pool.splice(chosenIdx, 1)[0];
          nextAssignments[picked.id] = { rank: r + 1, locked: false };
          assignedByRank[r].push(picked);
          rem[r][lv]--;
        }
      }
    }

    setAssignments(nextAssignments);
    triggerToast('Distributed cities prioritizing touching clusters (6-city cap enforced)');
  };

  const handleClear = (includeLocked: boolean) => {
    if (includeLocked) {
      setAssignments({});
    } else {
      setAssignments((prev) => {
        const kept: Record<string, Assignment> = {};
        Object.entries(prev).forEach(([id, val]) => {
          if (val.locked) kept[id] = val;
        });
        return kept;
      });
    }
    triggerToast(includeLocked ? 'All assignments reset' : 'Unlocked cities cleared');
  };

  // Discord export
  const handleCopyDiscord = () => {
    const lines = [
      "**Nevermore's 335 Watch — Royal City Territory Distribution (Max 6 Cities/Alliance)**",
      '',
    ];
    alliances.forEach((a) => {
      const owned = REALM_CITIES.filter((t) => assignments[t.id]?.rank === a.rank).sort(
        (x, y) => y.lv - x.lv
      );
      if (!owned.length) return;
      const touchingLabel = allianceStats.contiguous[a.rank] ? '🔗 Touching' : '⚠️ Split';
      const list = owned
        .map((t) => `Lv.${t.lv} (${BUFF_META[t.buff].label} ${t.val})`)
        .join(', ');
      lines.push(
        `**#${a.rank} [${a.tag}] ${a.name}** (${owned.length}/6 • ${touchingLabel}): ${list}`
      );
    });

    if (lines.length === 2) {
      triggerToast('No cities assigned yet');
      return;
    }

    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      triggerToast('Discord distribution list copied');
    });
  };

  // PNG export
  const handleDownloadPNG = () => {
    const svgEl = document.getElementById('s335-kingdom-map');
    if (!svgEl) return;
    const svgStr = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      const link = document.createElement('a');
      link.download = 'nevermore-335-city-distribution.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      triggerToast('PNG map downloaded');
    };
    img.src = url;
  };

  // Modal helpers
  const openModal = (tileId: string) => {
    const existing = assignments[tileId];
    setSelectedTileId(tileId);
    setModalRank(existing ? existing.rank : 0);
    setModalLocked(existing ? existing.locked : false);
  };

  const saveModal = () => {
    if (!selectedTileId) return;

    if (modalRank > 0) {
      const currentOwned = Object.entries(assignments).filter(
        ([id, a]) => a.rank === modalRank && id !== selectedTileId
      ).length;

      if (currentOwned >= MAX_CITIES_PER_ALLIANCE) {
        triggerToast(
          `Rank #${modalRank} already holds the maximum ${MAX_CITIES_PER_ALLIANCE} cities!`
        );
        return;
      }
    }

    setAssignments((prev) => {
      const copy = { ...prev };
      if (modalRank === 0) {
        delete copy[selectedTileId];
      } else {
        copy[selectedTileId] = { rank: modalRank, locked: modalLocked };
      }
      return copy;
    });
    setSelectedTileId(null);
  };

  const selectedTile = selectedTileId
    ? REALM_CITIES.find((t) => t.id === selectedTileId) || null
    : null;

  // Exact Royal City Hexagon centered at (512.0, 466.4)
  const royalCx = 512.0;
  const royalCy = 466.4;
  const royalHexPoints = [
    `${royalCx},${royalCy - 66}`,
    `${royalCx + 58},${royalCy - 33}`,
    `${royalCx + 58},${royalCy + 33}`,
    `${royalCx},${royalCy + 66}`,
    `${royalCx - 58},${royalCy + 33}`,
    `${royalCx - 58},${royalCy - 33}`,
  ].join(' ');

  return (
    <div className="min-h-screen bg-[#220d1c] text-white">
      {/* Sub-Header Bar */}
      <div className="border-b border-[#4a1d3d] bg-[#190915]/95 px-6 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-1.5 text-xs font-semibold text-pink-200 transition hover:bg-[#3e1935] hover:text-white"
            >
              ← Back to Watch
            </Link>
            <span className="rounded border border-amber-400/40 bg-amber-950/50 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
              Game Cap: 6 Cities / Alliance
            </span>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Royal City Territory &amp; City Distributor
              </h1>
              <p className="text-xs text-pink-200/65">
                Exact In-Game Territory Shapes &bull; {REALM_CITIES.length} Locked Cities
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleAutoDistribute}
              className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-[#1d0a18] shadow-sm transition hover:bg-amber-300"
            >
              ⚡ Auto-Distribute (Touching Clusters)
            </button>
            <button
              onClick={() => handleClear(false)}
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-2 text-xs font-semibold text-pink-100 transition hover:bg-[#3e1935]"
            >
              Clear Unlocked
            </button>
            <button
              onClick={() => handleClear(true)}
              className="rounded-lg border border-rose-800/70 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-900/60"
            >
              Reset All
            </button>
            <button
              onClick={handleCopyDiscord}
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-2 text-xs font-semibold text-pink-100 transition hover:bg-[#3e1935]"
            >
              📋 Copy Discord List
            </button>
            <button
              onClick={handleDownloadPNG}
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-2 text-xs font-semibold text-pink-100 transition hover:bg-[#3e1935]"
            >
              📷 Download PNG
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 p-4 lg:grid-cols-[410px_1fr]">
        {/* Left Sidebar */}
        <div className="flex flex-col gap-4">
          {/* 1. Top 15 Alliances */}
          <div className="rounded-xl border border-[#4a1d3d] bg-[#2b1024] p-4 shadow-lg">
            <div className="mb-3 flex items-center justify-between border-b border-[#4a1d3d] pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                1. Top 15 Alliances
              </h2>
              <button
                onClick={() => setBulkOpen((o) => !o)}
                className="rounded border border-[#5e274f] bg-[#3a1631] px-2.5 py-1 text-xs font-semibold text-pink-100 hover:bg-[#4a1d3f]"
              >
                {bulkOpen ? 'Close Paste' : 'Quick Paste List'}
              </button>
            </div>

            {bulkOpen && (
              <div className="mb-3 rounded-lg border border-[#5e274f] bg-[#1b0a16] p-3">
                <p className="mb-1.5 text-[11px] text-pink-200/75">
                  Paste Top 15 (one per line, e.g.{' '}
                  <code className="text-amber-300">1. [THC] TheHollowCrown</code>):
                </p>
                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={5}
                  placeholder={`1. [THC] TheHollowCrown\n2. [OPS] OLYMPUS\n3. [NODC] NODC...`}
                  className="w-full rounded border border-[#562247] bg-[#260e1f] p-2 text-xs text-white placeholder-pink-200/30 focus:border-amber-400 focus:outline-none"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    onClick={() => setBulkOpen(false)}
                    className="rounded border border-[#562247] px-2.5 py-1 text-xs text-pink-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleApplyBulk}
                    className="rounded bg-amber-400 px-2.5 py-1 text-xs font-bold text-[#1d0a18]"
                  >
                    Apply List
                  </button>
                </div>
              </div>
            )}

            <div className="flex max-h-[340px] flex-col gap-1.5 overflow-y-auto pr-1">
              {alliances.map((a, idx) => {
                const count = allianceStats.byRank[a.rank]?.length || 0;
                const isTouching = allianceStats.contiguous[a.rank];
                return (
                  <div
                    key={a.rank}
                    className="grid grid-cols-[28px_58px_1fr_24px_76px] items-center gap-1.5 rounded-lg border border-[#451b39] bg-[#1e0b19] px-2 py-1.5"
                  >
                    <span className="text-xs font-bold text-pink-300/60">#{a.rank}</span>
                    <input
                      type="text"
                      maxLength={6}
                      value={a.tag}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAlliances((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, tag: val } : item))
                        );
                      }}
                      className="w-full rounded border border-[#4a1d3d] bg-[#2b1024] px-1.5 py-1 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={a.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAlliances((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                        );
                      }}
                      className="w-full rounded border border-[#4a1d3d] bg-[#2b1024] px-2 py-1 text-xs text-pink-50 focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="color"
                      value={a.color}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAlliances((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, color: val } : item))
                        );
                      }}
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <div className="flex items-center justify-end gap-1 text-[11px] font-bold">
                      <span className="text-amber-300">{count}/6</span>
                      {count > 1 && (
                        <span
                          title={
                            isTouching
                              ? 'All cities connected border-to-border'
                              : 'Cluster split across non-touching tiles'
                          }
                        >
                          {isTouching ? '🔗' : '⚠️'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Cities of Realm Allocation Matrix */}
          <div className="rounded-xl border border-[#4a1d3d] bg-[#2b1024] p-4 shadow-lg">
            <div className="mb-3 flex items-center justify-between border-b border-[#4a1d3d] pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                2. Cities of Realm Quota (Max 6)
              </h2>
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              <button
                onClick={() => applyPreset('napOfficial')}
                className="rounded border border-amber-400/50 bg-[#3a1631] px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-[#4a1d3f]"
              >
                NAP Official (6/4)
              </button>
              <button
                onClick={() => applyPreset('sixFlat')}
                className="rounded border border-[#5e274f] bg-[#3a1631] px-2.5 py-1 text-[11px] font-semibold text-pink-100 hover:bg-[#4a1d3f]"
              >
                6-Cap Alt
              </button>
              <button
                onClick={() => applyPreset('zero')}
                className="rounded border border-[#5e274f] bg-[#3a1631] px-2.5 py-1 text-[11px] font-semibold text-pink-300/70 hover:bg-[#4a1d3f]"
              >
                Clear
              </button>
            </div>

            {/* Realm Inventory Bar */}
            <div className="mb-3 grid grid-cols-6 gap-1 rounded-lg border border-[#451b39] bg-[#1b0a16] p-2 text-center">
              {([6, 5, 4, 3, 2, 1] as const).map((lv) => {
                const req = inventoryStats.req[lv];
                const avail = inventoryStats.avail[lv];
                const over = req > avail;
                return (
                  <div key={lv}>
                    <div className="text-[10px] text-pink-200/70">Lv.{lv}</div>
                    <div
                      className={`text-xs font-bold ${
                        over ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {req}/{avail}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr className="border-b border-[#4a1d3d] text-[11px]">
                    <th className="py-1.5 text-pink-200/70">Rank</th>
                    {([6, 5, 4, 3, 2, 1] as const).map((lv) => (
                      <th key={lv} className="py-1.5">
                        <span
                          style={{ backgroundColor: LEVEL_COLORS[lv] }}
                          className="inline-block rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                        >
                          Lv{lv}
                        </span>
                      </th>
                    ))}
                    <th className="py-1.5 text-amber-300">Tot</th>
                  </tr>
                </thead>
                <tbody>
                  {quotas.map((q, rIdx) => {
                    const tot = q[6] + q[5] + q[4] + q[3] + q[2] + q[1];
                    const overCap = tot > MAX_CITIES_PER_ALLIANCE;
                    return (
                      <tr key={rIdx} className="border-b border-[#3d1733]">
                        <td className="py-1 font-bold text-pink-200/70">#{rIdx + 1}</td>
                        {([6, 5, 4, 3, 2, 1] as const).map((lv) => (
                          <td key={lv} className="py-1">
                            <input
                              type="number"
                              min={0}
                              max={6}
                              value={q[lv]}
                              onChange={(e) => {
                                const val = Math.max(
                                  0,
                                  Math.min(6, parseInt(e.target.value, 10) || 0)
                                );
                                setQuotas((prev) =>
                                  prev.map((row, i) =>
                                    i === rIdx ? { ...row, [lv]: val } : row
                                  )
                                );
                              }}
                              className="w-9 rounded border border-[#4a1d3d] bg-[#1b0a16] py-0.5 text-center text-xs text-white focus:border-amber-400 focus:outline-none"
                            />
                          </td>
                        ))}
                        <td
                          title={overCap ? 'Exceeds 6-city game limit!' : 'Total cities'}
                          className={`py-1 font-bold ${
                            overCap ? 'text-rose-400' : 'text-amber-300'
                          }`}
                        >
                          {tot}/6
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Map Area */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#4a1d3d] bg-[#2b1024] p-4 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#451b39] bg-[#1b0a16] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-4 text-xs text-pink-100">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showTags}
                  onChange={(e) => setShowTags(e.target.checked)}
                  className="accent-amber-400"
                />
                Alliance Tags &amp; Tints
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showIcons}
                  onChange={(e) => setShowIcons(e.target.checked)}
                  className="accent-amber-400"
                />
                Buff Icons
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showVals}
                  onChange={(e) => setShowVals(e.target.checked)}
                  className="accent-amber-400"
                />
                Buff Values
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showIds}
                  onChange={(e) => setShowIds(e.target.checked)}
                  className="accent-amber-400"
                />
                Tile IDs
              </label>
            </div>
            <span className="text-xs text-pink-200/65">
              Click any city tile to manually assign or lock 🔒
            </span>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#4a1d3d] bg-[#160812]">
            <svg
              id="s335-kingdom-map"
              viewBox="0 0 1280 900"
              className="block h-auto w-full select-none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <filter id="royalGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow
                    dx="0"
                    dy="0"
                    stdDeviation="6"
                    floodColor="#f5b942"
                    floodOpacity="0.65"
                  />
                </filter>
              </defs>

              <rect x="0" y="0" width="1280" height="900" fill="#180914" />

              {REALM_CITIES.map((tile) => {
                const assigned = assignments[tile.id];
                const alliance = assigned ? alliances[assigned.rank - 1] : null;
                const baseColor = LEVEL_COLORS[tile.lv];
                const buffInfo = BUFF_META[tile.buff];
                const iconText = `${showIcons ? buffInfo.icon : ''} ${
                  showVals ? tile.val : ''
                }`.trim();
                const pillW = 60;

                return (
                  <g
                    key={tile.id}
                    onClick={() => openModal(tile.id)}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  >
                    {/* Exact In-Game Polygon Shape */}
                    <polygon
                      points={tile.points}
                      fill={baseColor}
                      stroke="#140610"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />

                    {/* Assigned Alliance Color Overlay */}
                    {showTags && alliance && (
                      <polygon
                        points={tile.points}
                        fill={alliance.color}
                        fillOpacity="0.38"
                        stroke={alliance.color}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        pointerEvents="none"
                      />
                    )}

                    {/* Buff Symbol & Value */}
                    {(showIcons || showVals) && (
                      <text
                        x={tile.cx}
                        y={tile.cy + (showTags && alliance ? -10 : 5)}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="13.5"
                        fontWeight="700"
                        stroke="#140610"
                        strokeWidth="3"
                        paintOrder="stroke"
                        pointerEvents="none"
                      >
                        {iconText}
                      </text>
                    )}

                    {/* Assigned Alliance Tag Pill */}
                    {showTags && alliance && (
                      <>
                        <rect
                          x={tile.cx - pillW / 2}
                          y={tile.cy + 3}
                          width={pillW}
                          height="19"
                          rx="4"
                          fill="#180814"
                          fillOpacity="0.92"
                          stroke={alliance.color}
                          strokeWidth="1.5"
                          pointerEvents="none"
                        />
                        <text
                          x={tile.cx}
                          y={tile.cy + 16}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="11"
                          fontWeight="800"
                          pointerEvents="none"
                        >
                          {assigned.locked ? '🔒' : ''}
                          {alliance.tag}
                        </text>
                      </>
                    )}

                    {/* Optional Tile ID */}
                    {showIds && (
                      <text
                        x={tile.cx}
                        y={tile.cy - 23}
                        textAnchor="middle"
                        fill="#ffffff"
                        fillOpacity="0.85"
                        fontSize="9"
                        fontWeight="700"
                        pointerEvents="none"
                      >
                        {tile.id}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Central Royal City Hexagon */}
              <g filter="url(#royalGlow)">
                <polygon
                  points={royalHexPoints}
                  fill="#194475"
                  stroke="#f5b942"
                  strokeWidth="4"
                />
                <text x={royalCx} y={royalCy - 16} textAnchor="middle" fontSize="24">
                  👑
                </text>
                <text
                  x={royalCx}
                  y={royalCy + 11}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="16"
                  fontWeight="800"
                >
                  Royal
                </text>
                <text
                  x={royalCx}
                  y={royalCy + 29}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="16"
                  fontWeight="800"
                >
                  City
                </text>
              </g>

              {/* Right Legend Sidebar */}
              <rect
                x="1024"
                y="0"
                width="256"
                height="900"
                fill="#1d0b18"
                stroke="#4a1d3d"
                strokeWidth="2"
              />
              <text x="1046" y="42" fill="#ffffff" fontSize="21" fontWeight="800">
                LEGEND:
              </text>

              {([1, 2, 3, 4, 5, 6] as const).map((lv, i) => {
                const ly = 64 + i * 48;
                return (
                  <g key={lv}>
                    <rect
                      x="1046"
                      y={ly}
                      width="210"
                      height="36"
                      rx="7"
                      fill={LEVEL_COLORS[lv]}
                      stroke="#ffffff"
                      strokeOpacity="0.35"
                      strokeWidth="1.5"
                    />
                    <text
                      x="1151"
                      y={ly + 24}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="17"
                      fontWeight="800"
                    >
                      Lv. {lv} ({inventoryStats.avail[lv]})
                    </text>
                  </g>
                );
              })}

              <text x="1046" y="392" fill="#ffffff" fontSize="16" fontWeight="800">
                BUFF SYMBOLS:
              </text>

              {[
                { icon: '🪵', label: 'Timber Output' },
                { icon: '🌾', label: 'Grain Output' },
                { icon: '🌿', label: 'Herb Output' },
                { icon: '⚡', label: 'Grain Gather Spd' },
                { icon: '🔨', label: 'Building Spd' },
                { icon: '⚔️', label: 'Training Spd' },
                { icon: '📜', label: 'Research Spd' },
                { icon: '👑', label: 'Royal City' },
              ].map((b, i) => {
                const by = 428 + i * 46;
                return (
                  <g key={b.label}>
                    <text x="1056" y={by} fontSize="20">
                      {b.icon}
                    </text>
                    <text x="1093" y={by - 2} fill="#fce7f3" fontSize="15" fontWeight="600">
                      {b.label}
                    </text>
                  </g>
                );
              })}

              <text x="1046" y="845" fill="#f9a8d4" fontSize="13" fontWeight="700">
                Nevermore&apos;s 335 Watch
              </text>
              <text x="1046" y="872" fill="#ffffff" fontSize="16" fontWeight="800">
                By AllMightP
              </text>
            </svg>
          </div>
        </div>
      </div>

      {/* Tile Assignment Modal */}
      {selectedTile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#5e274f] bg-[#2b1024] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-amber-300">
              Tile {selectedTile.id} — Level {selectedTile.lv} City
            </h3>
            <p className="mt-1 text-xs text-pink-200/75">
              Buff: {BUFF_META[selectedTile.buff].icon} {BUFF_META[selectedTile.buff].label} (+
              {selectedTile.val})
            </p>

            <label className="mt-4 block text-xs font-semibold text-pink-100">
              Assigned Alliance (Max 6 Cities):
            </label>
            <select
              value={modalRank}
              onChange={(e) => setModalRank(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-[#562247] bg-[#1b0a16] p-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            >
              <option value={0}>-- Unassigned --</option>
              {alliances.map((a) => {
                const count = allianceStats.byRank[a.rank]?.length || 0;
                return (
                  <option key={a.rank} value={a.rank}>
                    #{a.rank} [{a.tag}] {a.name} ({count}/6)
                  </option>
                );
              })}
            </select>

            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-pink-100">
              <input
                type="checkbox"
                checked={modalLocked}
                onChange={(e) => setModalLocked(e.target.checked)}
                className="accent-amber-400"
              />
              Lock tile (keep during Auto-Distribute)
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setSelectedTileId(null)}
                className="rounded-lg border border-[#562247] px-3 py-1.5 text-xs text-pink-200 hover:bg-[#3a1631]"
              >
                Cancel
              </button>
              <button
                onClick={saveModal}
                className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-[#1d0a18] hover:bg-amber-300"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-amber-400/60 bg-[#2b1024] px-4 py-2.5 text-xs font-semibold text-amber-300 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
