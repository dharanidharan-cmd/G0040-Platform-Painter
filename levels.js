/**
 * levels.js — Five hand-crafted rounds for PLATFORM PAINTER
 * Logical canvas size: 1200 x 675
 */
(function (global) {
  'use strict';

  global.PLATFORM_PAINTER_LEVELS = [
    // =========================================================================
    // ROUND 1 — FIRST BRUSH (Easy Tutorial)
    // =========================================================================
    {
      id: 1,
      name: 'FIRST BRUSH',
      difficulty: 'Easy',
      diffClass: 'diff-easy',
      description: 'Learn to move, jump, and paint your first missing platform.',
      startInk: 100,
      timeLimit: 120,
      parPlatforms: 1,
      theme: {
        skyTop: '#bae6fd',
        skyBottom: '#fef9c3',
        hillBack: '#a7f3d0',
        hillFront: '#6ee7b7',
        platformFill: '#fef3c7',
        platformTop: '#34d399',
        paintColor: '#38bdf8',
        accent: '#0ea5e9'
      },
      spawn: { x: 85, y: 470 },
      exit: { x: 1075, y: 324, w: 52, h: 76, golden: false },
      platforms: [
        { x: 40, y: 520, w: 260, h: 36 },
        { x: 340, y: 460, w: 160, h: 32 },
        { x: 760, y: 460, w: 180, h: 32 },
        { x: 980, y: 400, w: 180, h: 36 }
      ],
      movingPlatforms: [],
      paintZones: [
        { x: 485, y: 380, w: 290, h: 140, label: 'PAINT HERE' }
      ],
      hazards: [],
      collectibles: [
        { type: 'drop', x: 420, y: 418 },
        { type: 'star', x: 630, y: 395 },
        { type: 'drop', x: 820, y: 418 },
        { type: 'ink', x: 890, y: 415, amount: 25 },
        { type: 'star', x: 1015, y: 348 },
        { type: 'star', x: 205, y: 462 }
      ],
      tutorialHints: [
        { x: 140, y: 395, title: '1. MOVE', text: 'Press A / D or ← / →' },
        { x: 360, y: 350, title: '2. JUMP', text: 'Press SPACE or ↑' },
        { x: 630, y: 315, title: '3. PAINT', text: 'Click & drag inside dashed zone!' },
        { x: 850, y: 330, title: '4. WATCH INK', text: 'Collect bottles & save ink!' },
        { x: 1095, y: 270, title: '5. EXIT', text: 'Reach the glowing door!' }
      ]
    },

    // =========================================================================
    // ROUND 2 — INK AND INSTINCT (Medium)
    // =========================================================================
    {
      id: 2,
      name: 'INK AND INSTINCT',
      difficulty: 'Medium',
      diffClass: 'diff-medium',
      description: 'Manage limited ink, collect refills, and dodge static spikes.',
      startInk: 65,
      timeLimit: 110,
      parPlatforms: 3,
      theme: {
        skyTop: '#e9d5ff',
        skyBottom: '#fce7f3',
        hillBack: '#ddd6fe',
        hillFront: '#c4b5fd',
        platformFill: '#fdf2f8',
        platformTop: '#a855f7',
        paintColor: '#fb7185',
        accent: '#ec4899'
      },
      spawn: { x: 68, y: 485 },
      exit: { x: 1095, y: 264, w: 52, h: 76, golden: false },
      platforms: [
        { x: 35, y: 540, w: 185, h: 32 },
        { x: 275, y: 480, w: 155, h: 28 },
        { x: 485, y: 260, w: 100, h: 24 }, // high optional star platform
        { x: 655, y: 450, w: 155, h: 28 },
        { x: 1045, y: 340, w: 130, h: 32 }
      ],
      movingPlatforms: [],
      paintZones: [
        { x: 425, y: 315, w: 235, h: 215, label: 'PAINT ZONE' },
        { x: 805, y: 265, w: 245, h: 240, label: 'PAINT ZONE' }
      ],
      hazards: [
        // Static spikes on platform 2
        { type: 'staticSpike', x: 332, y: 462, w: 42, h: 18, dir: 'up' },
        // Floating spike block inside zone 2
        { type: 'staticSpike', x: 905, y: 380, w: 46, h: 22, dir: 'up' },
        { type: 'staticSpike', x: 905, y: 402, w: 46, h: 20, dir: 'down' }
      ],
      collectibles: [
        { type: 'drop', x: 155, y: 495 },
        { type: 'star', x: 353, y: 405 },
        { type: 'star', x: 535, y: 215 },
        { type: 'drop', x: 505, y: 218 },
        { type: 'ink', x: 732, y: 406, amount: 30 },
        { type: 'drop', x: 870, y: 310 },
        { type: 'star', x: 965, y: 295 }
      ],
      tutorialHints: []
    },

    // =========================================================================
    // ROUND 3 — THE MOVING CANVAS (Hard)
    // =========================================================================
    {
      id: 3,
      name: 'THE MOVING CANVAS',
      difficulty: 'Hard',
      diffClass: 'diff-hard',
      description: 'Vertical climb with moving platforms and patrolling hazards.',
      startInk: 60,
      timeLimit: 100,
      parPlatforms: 3,
      theme: {
        skyTop: '#ccfbf1',
        skyBottom: '#fef3c7',
        hillBack: '#99f6e4',
        hillFront: '#5eead4',
        platformFill: '#fffbeb',
        platformTop: '#14b8a6',
        paintColor: '#06b6d4',
        accent: '#0d9488'
      },
      spawn: { x: 72, y: 525 },
      exit: { x: 1085, y: 104, w: 52, h: 76, golden: false },
      platforms: [
        { x: 40, y: 580, w: 170, h: 32 },
        { x: 565, y: 535, w: 165, h: 28 },
        { x: 220, y: 345, w: 165, h: 28 },
        { x: 225, y: 195, w: 145, h: 28 },
        { x: 620, y: 195, w: 130, h: 28 },
        { x: 985, y: 180, w: 175, h: 32 }
      ],
      movingPlatforms: [
        { x: 245, y: 550, w: 110, h: 24, x1: 240, y1: 550, x2: 430, y2: 550, speed: 95 },
        { x: 75, y: 220, w: 110, h: 24, x1: 75, y1: 205, x2: 75, y2: 345, speed: 75 }
      ],
      paintZones: [
        { x: 420, y: 330, w: 255, h: 185, label: 'PAINT ZONE' },
        { x: 375, y: 120, w: 240, h: 155, label: 'PAINT ZONE' },
        { x: 755, y: 120, w: 225, h: 155, label: 'PAINT ZONE' }
      ],
      hazards: [
        // Risky moving spike guarding ink bottle on lower-right ledge
        { type: 'movingSpike', x: 600, y: 517, w: 36, h: 18, x1: 585, y1: 517, x2: 690, y2: 517, speed: 85, dir: 'up' },
        // Floating patrolling hazard across zone 1
        { type: 'movingSpike', x: 480, y: 412, w: 46, h: 20, x1: 455, y1: 412, x2: 615, y2: 412, speed: 105, dir: 'up' },
        // Rotating blades in upper zones
        { type: 'rotating', x: 495, y: 195, radius: 24, speed: 2.3 },
        { type: 'rotating', x: 865, y: 190, radius: 24, speed: -2.6 }
      ],
      collectibles: [
        { type: 'drop', x: 335, y: 505 },
        { type: 'ink', x: 648, y: 492, amount: 35 },
        { type: 'star', x: 702, y: 486 },
        { type: 'drop', x: 300, y: 300 },
        { type: 'ink', x: 270, y: 152, amount: 25 },
        { type: 'star', x: 335, y: 148 },
        { type: 'drop', x: 685, y: 152 },
        { type: 'star', x: 865, y: 132 }
      ],
      tutorialHints: []
    },

    // =========================================================================
    // ROUND 4 — HAZARD GALLERY (Very Hard)
    // =========================================================================
    {
      id: 4,
      name: 'HAZARD GALLERY',
      difficulty: 'Very Hard',
      diffClass: 'diff-vhard',
      description: 'Time your strokes through timed zones, falling blocks & spinning traps.',
      startInk: 55,
      timeLimit: 85,
      parPlatforms: 4,
      theme: {
        skyTop: '#ffedd5',
        skyBottom: '#fecdd3',
        hillBack: '#fed7aa',
        hillFront: '#fda4af',
        platformFill: '#fff7ed',
        platformTop: '#f97316',
        paintColor: '#8b5cf6',
        accent: '#ea580c'
      },
      spawn: { x: 65, y: 185 },
      exit: { x: 1095, y: 139, w: 52, h: 76, golden: false },
      platforms: [
        { x: 30, y: 240, w: 145, h: 30 },
        { x: 405, y: 260, w: 135, h: 28 },
        { x: 570, y: 345, w: 130, h: 26 },
        { x: 715, y: 540, w: 180, h: 28 }, // optional lower ink/star island
        { x: 1065, y: 215, w: 110, h: 30 }
      ],
      movingPlatforms: [],
      paintZones: [
        { x: 180, y: 170, w: 220, h: 165, label: 'PAINT ZONE' },
        { x: 705, y: 265, w: 215, h: 225, label: 'PAINT ZONE' },
        { x: 925, y: 195, w: 135, h: 320, label: 'PAINT ZONE' }
      ],
      hazards: [
        // Timed danger zone in first gap
        { type: 'timedZone', x: 240, y: 155, w: 105, h: 195, safeTime: 2.3, warnTime: 1.0, activeTime: 1.5, phase: 0 },
        // Falling spiked block above narrow bridge
        { type: 'falling', x: 615, y: 95, w: 40, h: 42, triggerXMin: 540, triggerXMax: 695, floorY: 345 },
        // Rotating blade + moving spike in center gallery
        { type: 'rotating', x: 810, y: 320, radius: 24, speed: 2.8 },
        { type: 'movingSpike', x: 740, y: 432, w: 40, h: 18, x1: 725, y1: 432, x2: 875, y2: 432, speed: 120, dir: 'up' },
        // Timed danger zone in final climb
        { type: 'timedZone', x: 940, y: 295, w: 105, h: 115, safeTime: 2.2, warnTime: 1.0, activeTime: 1.4, phase: 1.4 }
      ],
      collectibles: [
        { type: 'star', x: 292, y: 195 },
        { type: 'ink', x: 472, y: 216, amount: 25 },
        { type: 'drop', x: 635, y: 302 },
        { type: 'ink', x: 765, y: 496, amount: 30 },
        { type: 'star', x: 835, y: 492 },
        { type: 'drop', x: 810, y: 258 },
        { type: 'star', x: 992, y: 235 }
      ],
      tutorialHints: []
    },

    // =========================================================================
    // ROUND 5 — THE MASTERPIECE (Final Challenge)
    // =========================================================================
    {
      id: 5,
      name: 'THE MASTERPIECE',
      difficulty: 'Final',
      diffClass: 'diff-final',
      description: 'Multiple routes, extreme ink scarcity, and every hazard combined.',
      startInk: 48,
      timeLimit: 95,
      parPlatforms: 4,
      theme: {
        skyTop: '#ddd6fe',
        skyBottom: '#bae6fd',
        hillBack: '#fbcfe8',
        hillFront: '#a5b4fc',
        platformFill: '#fefce8',
        platformTop: '#eab308',
        paintColor: '#22d3ee',
        accent: '#f59e0b',
        starlit: true
      },
      spawn: { x: 60, y: 485 },
      exit: { x: 1095, y: 114, w: 52, h: 76, golden: true },
      platforms: [
        { x: 30, y: 540, w: 145, h: 32 },
        { x: 575, y: 335, w: 120, h: 28 }, // Upper-Mid Hub
        { x: 545, y: 565, w: 145, h: 28 }, // Lower-Mid Hub
        { x: 795, y: 340, w: 90, h: 26 },  // Pre-Gauntlet Island
        { x: 1065, y: 190, w: 110, h: 32 } // Golden Exit Platform
      ],
      movingPlatforms: [
        { x: 205, y: 475, w: 95, h: 22, x1: 205, y1: 475, x2: 325, y2: 475, speed: 105 },
        { x: 700, y: 420, w: 85, h: 22, x1: 700, y1: 345, x2: 700, y2: 545, speed: 90 }
      ],
      paintZones: [
        { x: 330, y: 295, w: 235, h: 200, label: 'UPPER ROUTE' },
        { x: 195, y: 495, w: 345, h: 130, label: 'LOWER ROUTE' },
        { x: 890, y: 155, w: 170, h: 240, label: 'FINAL CANVAS' }
      ],
      hazards: [
        // Upper route rotating obstacle
        { type: 'rotating', x: 445, y: 388, radius: 25, speed: 3.0 },
        // Lower route static spikes + timed danger zone
        { type: 'staticSpike', x: 265, y: 605, w: 92, h: 20, dir: 'up' },
        { type: 'timedZone', x: 375, y: 495, w: 95, h: 125, safeTime: 2.1, warnTime: 1.0, activeTime: 1.5, phase: 0.5 },
        // Falling block above pre-gauntlet island
        { type: 'falling', x: 820, y: 75, w: 40, h: 42, triggerXMin: 790, triggerXMax: 890, floorY: 340 },
        // Final gauntlet moving spike & rotating blade
        { type: 'movingSpike', x: 910, y: 270, w: 38, h: 18, x1: 898, y1: 270, x2: 1018, y2: 270, speed: 115, dir: 'up' },
        { type: 'rotating', x: 970, y: 348, radius: 22, speed: -2.9 }
      ],
      collectibles: [
        { type: 'drop', x: 265, y: 432 },
        { type: 'star', x: 445, y: 318 },
        { type: 'ink', x: 635, y: 292, amount: 30 },
        { type: 'ink', x: 605, y: 522, amount: 30 },
        { type: 'star', x: 655, y: 516 },
        { type: 'drop', x: 840, y: 298 },
        { type: 'star', x: 970, y: 172 },
        { type: 'drop', x: 925, y: 205 }
      ],
      tutorialHints: []
    }
  ];
})(window);
