// Simple API test script
const API_BASE = 'http://localhost:3000';

async function testAPI() {
    console.log('🧪 Testing Habitly API endpoints...\n');
    
    // Test server health
    try {
        const response = await fetch(`${API_BASE}/test`);
        const text = await response.text();
        console.log('✅ Server Health:', text.includes('Server is working') ? 'OK' : 'FAILED');
    } catch (err) {
        console.log('❌ Server Health: FAILED -', err.message);
        return;
    }
    
    // Test authentication (should fail without login)
    try {
        const response = await fetch(`${API_BASE}/api/dashboard`);
        console.log('✅ Auth Protection:', response.status === 401 ? 'OK' : 'FAILED');
    } catch (err) {
        console.log('❌ Auth Protection: FAILED -', err.message);
    }
    
    // Test static files
    try {
        const response = await fetch(`${API_BASE}/app`);
        const html = await response.text();
        console.log('✅ App Route:', html.includes('<!DOCTYPE html>') ? 'OK' : 'FAILED');
        console.log('✅ HTML Content:', html.includes('Habitly - Dashboard') ? 'OK' : 'FAILED');
    } catch (err) {
        console.log('❌ App Route: FAILED -', err.message);
    }
    
    console.log('\n🎯 API Test Complete!');
}

testAPI();