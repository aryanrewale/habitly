// Weekly Intelligence Engine - 7-day analysis and recommendations
class WeeklyAnalyzer {
    static analyzeWeeklyProgress(weekData, targets, profile) {
        const avgProtein = this.calculateAverage(weekData.protein);
        const avgCalories = this.calculateAverage(weekData.calories);
        const workoutConsistency = weekData.workouts.length;
        const weightChange = this.calculateWeightChange(weekData.weights);

        const report = {
            avgProtein,
            avgCalories,
            workoutConsistency,
            weightChange,
            recommendations: []
        };

        // Protein analysis
        if (avgProtein < targets.protein * 0.8) {
            report.recommendations.push({
                type: 'protein',
                priority: 'high',
                message: `👉 Increase protein by ${Math.round(targets.protein - avgProtein)}g daily`,
                action: 'Add protein-rich foods'
            });
        }

        // Calorie consistency
        const calorieVariance = this.calculateVariance(weekData.calories);
        if (calorieVariance > 300) {
            report.recommendations.push({
                type: 'calories',
                priority: 'medium',
                message: '👉 Calorie intake too inconsistent',
                action: 'Maintain steady daily intake'
            });
        }

        // Weight progress
        if (profile.goal === 'cut' && weightChange > -0.2) {
            report.recommendations.push({
                type: 'weight',
                priority: 'high',
                message: `Weight drop: ${weightChange}kg (Too slow for cut)`,
                action: '👉 Reduce 150 calories'
            });
        } else if (profile.goal === 'bulk' && weightChange < 0.2) {
            report.recommendations.push({
                type: 'weight',
                priority: 'high',
                message: `Weight gain: ${weightChange}kg (Too slow for bulk)`,
                action: '👉 Increase 200 calories'
            });
        }

        // Workout consistency
        const targetWorkouts = profile.gymFrequency || 4;
        if (workoutConsistency < targetWorkouts) {
            report.recommendations.push({
                type: 'workout',
                priority: 'medium',
                message: `Workout consistency: ${workoutConsistency}/${targetWorkouts} days`,
                action: '👉 Add 2 more sessions this week'
            });
        }

        return report;
    }

    static calculateAverage(arr) {
        if (!arr || arr.length === 0) return 0;
        return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
    }

    static calculateVariance(arr) {
        if (!arr || arr.length === 0) return 0;
        const avg = this.calculateAverage(arr);
        const squareDiffs = arr.map(value => Math.pow(value - avg, 2));
        return Math.sqrt(squareDiffs.reduce((a, b) => a + b, 0) / arr.length);
    }

    static calculateWeightChange(weights) {
        if (!weights || weights.length < 2) return 0;
        return Number((weights[weights.length - 1] - weights[0]).toFixed(1));
    }
}

module.exports = WeeklyAnalyzer;
