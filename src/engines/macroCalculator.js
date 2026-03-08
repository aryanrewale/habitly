// Macro Calculator Engine - BMR, TDEE, Target Calories, Protein
class MacroCalculator {
    static calculateBMR(weight, height, age, gender) {
        if (gender === 'male') {
            return (10 * weight) + (6.25 * height) - (5 * age) + 5;
        }
        return (10 * weight) + (6.25 * height) - (5 * age) - 161;
    }

    static calculateTDEE(bmr, activityLevel) {
        const multipliers = {
            sedentary: 1.2,
            light: 1.375,
            moderate: 1.55,
            very: 1.725,
            extra: 1.9
        };
        return bmr * (multipliers[activityLevel] || 1.2);
    }

    static calculateTargetCalories(tdee, goal) {
        const adjustments = { cut: -500, bulk: +300, maintain: 0 };
        return Math.round(tdee + (adjustments[goal] || 0));
    }

    static calculateProtein(weight, goal) {
        const multipliers = { cut: 2.2, bulk: 2.0, maintain: 1.8 };
        return Math.round(weight * (multipliers[goal] || 1.8));
    }

    static calculateFat(targetCalories) {
        return Math.round((targetCalories * 0.27) / 9);
    }

    static calculateCarbs(targetCalories, protein, fat) {
        const remainingCal = targetCalories - (protein * 4) - (fat * 9);
        return Math.round(remainingCal / 4);
    }

    static calculateMacros(profile) {
        const { weight, height, age, gender, activityLevel, goal } = profile;
        const bmr = this.calculateBMR(weight, height, age, gender);
        const tdee = this.calculateTDEE(bmr, activityLevel);
        const targetCalories = this.calculateTargetCalories(tdee, goal);
        const protein = this.calculateProtein(weight, goal);
        const fat = this.calculateFat(targetCalories);
        const carbs = this.calculateCarbs(targetCalories, protein, fat);

        return { bmr: Math.round(bmr), tdee: Math.round(tdee), targetCalories, protein, fat, carbs };
    }
}

module.exports = MacroCalculator;
