// "Am I Doing It Right?" Engine - Quick status check
class StatusChecker {
    static checkStatus(last7Days, targets, profile) {
        const checks = {
            caloriesConsistent: this.checkCalorieConsistency(last7Days.calories, targets.targetCalories),
            proteinAdequate: this.checkProteinAdequacy(last7Days.protein, targets.protein),
            workoutGood: this.checkWorkoutFrequency(last7Days.workouts, profile.gymFrequency),
            progressOnTrack: this.checkProgressRate(last7Days.weights, profile.goal),
            overall: 'warning'
        };

        const passCount = Object.values(checks).filter(c => c.status === 'good').length;
        
        if (passCount >= 3) checks.overall = 'good';
        else if (passCount <= 1) checks.overall = 'fix';

        return checks;
    }

    static checkCalorieConsistency(calories, target) {
        const avg = calories.reduce((a, b) => a + b, 0) / calories.length;
        const variance = Math.abs(avg - target);
        
        if (variance <= target * 0.1) {
            return { status: 'good', message: '✔ You are on track', color: 'green' };
        }
        return { status: 'warning', message: '⚠ Calories inconsistent', color: 'yellow' };
    }

    static checkProteinAdequacy(protein, target) {
        const avg = protein.reduce((a, b) => a + b, 0) / protein.length;
        
        if (avg >= target * 0.9) {
            return { status: 'good', message: '✔ Protein good', color: 'green' };
        }
        return { status: 'fix', message: '⚠ Protein low', color: 'red' };
    }

    static checkWorkoutFrequency(workouts, targetFreq) {
        if (workouts.length >= targetFreq) {
            return { status: 'good', message: '✔ Workout good', color: 'green' };
        }
        return { status: 'warning', message: '⚠ Workout frequency low', color: 'yellow' };
    }

    static checkProgressRate(weights, goal) {
        if (weights.length < 2) {
            return { status: 'warning', message: '⚠ Need more data', color: 'yellow' };
        }
        
        const change = weights[weights.length - 1] - weights[0];
        
        if (goal === 'cut' && change < -0.2) {
            return { status: 'good', message: '✔ Weight loss on track', color: 'green' };
        } else if (goal === 'bulk' && change > 0.2) {
            return { status: 'good', message: '✔ Weight gain on track', color: 'green' };
        } else if (goal === 'maintain' && Math.abs(change) < 0.5) {
            return { status: 'good', message: '✔ Weight stable', color: 'green' };
        }
        
        return { status: 'fix', message: '⚠ Progress needs adjustment', color: 'red' };
    }
}

module.exports = StatusChecker;
