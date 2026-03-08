// Daily Analysis Engine - Smart tracking with color-coded feedback
class DailyAnalyzer {
    static analyzeDailyIntake(todayData, targets) {
        const analysis = {
            calories: this.analyzeCalories(todayData.calories, targets.targetCalories),
            protein: this.analyzeProtein(todayData.protein, targets.protein),
            fiber: this.analyzeFiber(todayData.fiber),
            water: this.analyzeWater(todayData.water),
            overall: 'yellow'
        };

        const scores = Object.values(analysis).filter(a => a.status).map(a => a.status);
        const greenCount = scores.filter(s => s === 'green').length;
        const redCount = scores.filter(s => s === 'red').length;

        if (greenCount >= 3) analysis.overall = 'green';
        else if (redCount >= 2) analysis.overall = 'red';

        return analysis;
    }

    static analyzeCalories(current, target) {
        const diff = Math.abs(current - target);
        const percentage = (diff / target) * 100;

        if (percentage <= 10) {
            return { status: 'green', message: '🟢 Calories on track', icon: '✔' };
        } else if (current < target) {
            return { status: 'yellow', message: '🟡 Calories slightly low', icon: '⚠' };
        }
        return { status: 'red', message: '🔴 Calories too high', icon: '✖' };
    }

    static analyzeProtein(current, target) {
        const percentage = (current / target) * 100;

        if (percentage >= 90) {
            return { status: 'green', message: '🟢 Protein goal met', icon: '✔' };
        } else if (percentage >= 70) {
            return { status: 'yellow', message: '🟡 You are low on protein today', icon: '⚠' };
        }
        return { status: 'red', message: '🔴 Protein very low', icon: '✖' };
    }

    static analyzeFiber(current) {
        if (current >= 25) {
            return { status: 'green', message: '🟢 Fiber intake good', icon: '✔' };
        } else if (current >= 15) {
            return { status: 'yellow', message: '🟡 Fiber intake low', icon: '⚠' };
        }
        return { status: 'red', message: '🔴 Fiber intake very low', icon: '✖' };
    }

    static analyzeWater(current) {
        if (current >= 8) {
            return { status: 'green', message: '🟢 Hydration excellent', icon: '✔' };
        } else if (current >= 6) {
            return { status: 'yellow', message: '🟡 Drink more water', icon: '⚠' };
        }
        return { status: 'red', message: '🔴 Hydration critical', icon: '✖' };
    }
}

module.exports = DailyAnalyzer;
