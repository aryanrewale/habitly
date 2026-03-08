// AI Service for health recommendations and insights
class AIHealthService {
    constructor() {
        this.mealDatabase = {
            breakfast: [
                { name: "Oatmeal with Berries", calories: 250, protein: 8, carbs: 45, fat: 4, benefits: "High fiber, antioxidants" },
                { name: "Greek Yogurt Parfait", calories: 200, protein: 15, carbs: 25, fat: 3, benefits: "Probiotics, protein" },
                { name: "Avocado Toast", calories: 300, protein: 8, carbs: 30, fat: 18, benefits: "Healthy fats, fiber" },
                { name: "Protein Smoothie", calories: 280, protein: 25, carbs: 20, fat: 8, benefits: "Quick protein, vitamins" }
            ],
            lunch: [
                { name: "Grilled Chicken Salad", calories: 350, protein: 30, carbs: 15, fat: 18, benefits: "Lean protein, vitamins" },
                { name: "Quinoa Bowl", calories: 400, protein: 15, carbs: 60, fat: 12, benefits: "Complete protein, fiber" },
                { name: "Salmon with Vegetables", calories: 450, protein: 35, carbs: 20, fat: 25, benefits: "Omega-3, antioxidants" },
                { name: "Turkey Wrap", calories: 320, protein: 25, carbs: 35, fat: 10, benefits: "Balanced macros" }
            ],
            dinner: [
                { name: "Lean Beef Stir-fry", calories: 380, protein: 28, carbs: 25, fat: 18, benefits: "Iron, protein" },
                { name: "Baked Cod with Rice", calories: 320, protein: 30, carbs: 40, fat: 5, benefits: "Low fat, protein" },
                { name: "Vegetable Curry", calories: 280, protein: 12, carbs: 45, fat: 8, benefits: "Plant protein, spices" },
                { name: "Grilled Tofu Bowl", calories: 350, protein: 20, carbs: 30, fat: 15, benefits: "Plant protein, fiber" }
            ],
            snacks: [
                { name: "Mixed Nuts", calories: 160, protein: 6, carbs: 6, fat: 14, benefits: "Healthy fats, protein" },
                { name: "Apple with Peanut Butter", calories: 190, protein: 8, carbs: 20, fat: 12, benefits: "Fiber, protein" },
                { name: "Protein Bar", calories: 200, protein: 20, carbs: 15, fat: 8, benefits: "Convenient protein" },
                { name: "Greek Yogurt", calories: 100, protein: 15, carbs: 8, fat: 0, benefits: "Probiotics, protein" }
            ]
        };

        this.workoutPlans = {
            beginner: {
                cardio: ["10min Walk", "15min Light Jog", "20min Cycling"],
                strength: ["Bodyweight Squats", "Push-ups", "Planks"],
                yoga: ["Basic Sun Salutation", "Gentle Stretches", "Breathing Exercises"]
            },
            intermediate: {
                cardio: ["30min Running", "45min Cycling", "HIIT 20min"],
                strength: ["Weight Training", "Resistance Bands", "Compound Movements"],
                yoga: ["Vinyasa Flow", "Power Yoga", "Balance Poses"]
            },
            advanced: {
                cardio: ["60min Running", "Interval Training", "CrossFit"],
                strength: ["Heavy Lifting", "Olympic Lifts", "Advanced Calisthenics"],
                yoga: ["Advanced Poses", "Hot Yoga", "Inversions"]
            }
        };
    }

    // AI Meal Recommendations
    getMealRecommendations(profile, goals, mealType) {
        const targetCalories = this.calculateTargetCalories(profile, goals);
        const mealCalories = this.getMealCalorieTarget(targetCalories, mealType);
        
        const meals = this.mealDatabase[mealType] || [];
        const suitable = meals.filter(meal => 
            Math.abs(meal.calories - mealCalories) <= 100
        );

        return suitable.length > 0 ? suitable : meals.slice(0, 2);
    }

    // AI Workout Suggestions
    getWorkoutSuggestions(profile, preferences, fitnessLevel) {
        const level = fitnessLevel || 'beginner';
        const workouts = this.workoutPlans[level] || this.workoutPlans.beginner;
        
        const suggestions = [];
        Object.keys(workouts).forEach(type => {
            if (!preferences || preferences.includes(type)) {
                suggestions.push({
                    type,
                    exercises: workouts[type],
                    duration: this.getWorkoutDuration(level, type),
                    calories: this.estimateCaloriesBurn(level, type, profile.weight)
                });
            }
        });

        return suggestions;
    }

    // AI Health Insights
    generateHealthInsights(profile, recentData) {
        const insights = [];
        
        // BMI Analysis
        if (profile.height && profile.weight) {
            const bmi = profile.weight / ((profile.height / 100) ** 2);
            insights.push({
                type: 'bmi',
                title: 'BMI Analysis',
                message: this.getBMIInsight(bmi),
                priority: bmi < 18.5 || bmi > 25 ? 'high' : 'normal'
            });
        }

        // Calorie Analysis
        if (recentData.calories) {
            const avgCalories = recentData.calories.reduce((a, b) => a + b, 0) / recentData.calories.length;
            const target = this.calculateTargetCalories(profile, profile.goal);
            insights.push({
                type: 'calories',
                title: 'Calorie Intake',
                message: this.getCalorieInsight(avgCalories, target),
                priority: Math.abs(avgCalories - target) > 300 ? 'medium' : 'normal'
            });
        }

        // Water Analysis
        if (recentData.water) {
            const avgWater = recentData.water.reduce((a, b) => a + b, 0) / recentData.water.length;
            insights.push({
                type: 'water',
                title: 'Hydration',
                message: this.getWaterInsight(avgWater),
                priority: avgWater < 6 ? 'medium' : 'normal'
            });
        }

        // Workout Consistency
        if (recentData.workouts) {
            insights.push({
                type: 'exercise',
                title: 'Exercise Consistency',
                message: this.getWorkoutInsight(recentData.workouts.length),
                priority: recentData.workouts.length < 3 ? 'medium' : 'normal'
            });
        }

        return insights;
    }

    // AI Chatbot Response
    getChatbotResponse(message, userContext) {
        const lowerMessage = message.toLowerCase();
        
        // Meal-related queries
        if (lowerMessage.includes('meal') || lowerMessage.includes('food') || lowerMessage.includes('eat')) {
            return this.getMealAdvice(lowerMessage, userContext);
        }
        
        // Workout-related queries
        if (lowerMessage.includes('workout') || lowerMessage.includes('exercise') || lowerMessage.includes('fitness')) {
            return this.getWorkoutAdvice(lowerMessage, userContext);
        }
        
        // Weight-related queries
        if (lowerMessage.includes('weight') || lowerMessage.includes('lose') || lowerMessage.includes('gain')) {
            return this.getWeightAdvice(lowerMessage, userContext);
        }
        
        // General health queries
        if (lowerMessage.includes('health') || lowerMessage.includes('tips') || lowerMessage.includes('advice')) {
            return this.getGeneralHealthAdvice(userContext);
        }

        // Default response
        return {
            message: "I'm here to help with your health and fitness journey! Ask me about meals, workouts, weight management, or general health tips.",
            suggestions: ["What should I eat for breakfast?", "Suggest a workout plan", "How can I lose weight?", "Give me health tips"]
        };
    }

    // Helper Methods
    calculateTargetCalories(profile, goal) {
        if (!profile.weight || !profile.height || !profile.age) return 2000;
        
        // Basic BMR calculation
        const bmr = profile.gender === 'female' 
            ? 655 + (9.6 * profile.weight) + (1.8 * profile.height) - (4.7 * profile.age)
            : 66 + (13.7 * profile.weight) + (5 * profile.height) - (6.8 * profile.age);
        
        const activityMultiplier = {
            sedentary: 1.2,
            light: 1.375,
            moderate: 1.55,
            very: 1.725,
            extra: 1.9
        };
        
        const tdee = bmr * (activityMultiplier[profile.activityLevel] || 1.55);
        
        const goalAdjustment = {
            lose: -500,
            maintain: 0,
            gain: 500,
            muscle: 300
        };
        
        return Math.round(tdee + (goalAdjustment[goal] || 0));
    }

    getMealCalorieTarget(totalCalories, mealType) {
        const distribution = {
            breakfast: 0.25,
            lunch: 0.35,
            dinner: 0.30,
            snacks: 0.10
        };
        return Math.round(totalCalories * (distribution[mealType] || 0.25));
    }

    getWorkoutDuration(level, type) {
        const durations = {
            beginner: { cardio: 20, strength: 30, yoga: 30 },
            intermediate: { cardio: 35, strength: 45, yoga: 45 },
            advanced: { cardio: 50, strength: 60, yoga: 60 }
        };
        return durations[level][type] || 30;
    }

    estimateCaloriesBurn(level, type, weight = 70) {
        const rates = {
            beginner: { cardio: 8, strength: 6, yoga: 3 },
            intermediate: { cardio: 10, strength: 8, yoga: 4 },
            advanced: { cardio: 12, strength: 10, yoga: 5 }
        };
        const duration = this.getWorkoutDuration(level, type);
        return Math.round((rates[level][type] || 8) * (weight / 70) * (duration / 60) * 60);
    }

    getBMIInsight(bmi) {
        if (bmi < 18.5) return "Your BMI suggests you're underweight. Consider increasing calorie intake with nutrient-dense foods.";
        if (bmi < 25) return "Great! Your BMI is in the healthy range. Maintain your current lifestyle.";
        if (bmi < 30) return "Your BMI indicates you're overweight. A balanced diet and regular exercise can help.";
        return "Your BMI suggests obesity. Consider consulting a healthcare provider for a personalized plan.";
    }

    getCalorieInsight(avg, target) {
        const diff = avg - target;
        if (Math.abs(diff) <= 100) return "Your calorie intake is well-balanced! Keep it up.";
        if (diff > 100) return `You're consuming ${Math.round(diff)} calories above your target. Consider reducing portion sizes.`;
        return `You're ${Math.round(-diff)} calories below your target. Try adding healthy snacks.`;
    }

    getWaterInsight(avg) {
        if (avg >= 8) return "Excellent hydration! You're meeting your daily water goals.";
        if (avg >= 6) return "Good hydration, but try to drink 1-2 more glasses daily.";
        return "You need to increase your water intake. Aim for at least 8 glasses daily.";
    }

    getWorkoutInsight(count) {
        if (count >= 5) return "Amazing workout consistency! You're exceeding fitness recommendations.";
        if (count >= 3) return "Good job maintaining regular exercise! Keep up the routine.";
        return "Try to increase your workout frequency. Aim for at least 3 sessions per week.";
    }

    getMealAdvice(message, context) {
        if (message.includes('breakfast')) {
            return {
                message: "For breakfast, I recommend protein-rich options like Greek yogurt with berries or oatmeal with nuts. These provide sustained energy for your morning.",
                suggestions: ["Show breakfast recommendations", "Calculate my calorie needs", "What's a healthy breakfast?"]
            };
        }
        return {
            message: "I can help you plan balanced meals based on your goals. What specific meal are you planning?",
            suggestions: ["Breakfast ideas", "Lunch suggestions", "Dinner recipes", "Healthy snacks"]
        };
    }

    getWorkoutAdvice(message, context) {
        return {
            message: "Based on your fitness level, I recommend starting with 3 workouts per week, mixing cardio and strength training. Would you like a personalized plan?",
            suggestions: ["Create workout plan", "Beginner exercises", "Cardio vs strength", "How often to exercise?"]
        };
    }

    getWeightAdvice(message, context) {
        if (message.includes('lose')) {
            return {
                message: "For healthy weight loss, aim for a 500-calorie daily deficit through diet and exercise. This typically results in 1-2 pounds per week.",
                suggestions: ["Calculate calorie deficit", "Weight loss meal plan", "Best exercises for weight loss"]
            };
        }
        return {
            message: "Weight management depends on your goals. I can help create a personalized plan based on your target.",
            suggestions: ["Weight loss tips", "Muscle building", "Maintain current weight"]
        };
    }

    getGeneralHealthAdvice(context) {
        const tips = [
            "Stay hydrated with 8+ glasses of water daily",
            "Aim for 7-9 hours of quality sleep",
            "Include 5 servings of fruits and vegetables daily",
            "Exercise for at least 150 minutes per week",
            "Practice stress management techniques"
        ];
        
        return {
            message: `Here's a key health tip: ${tips[Math.floor(Math.random() * tips.length)]}`,
            suggestions: ["More health tips", "Nutrition advice", "Exercise guidance", "Sleep recommendations"]
        };
    }
}

// Export for use in main app
window.AIHealthService = AIHealthService;