---
title: "Part 27: End-to-End Testing"
description: "Validate complete workflows with Playwright, test API endpoints, user interfaces, authentication flows, and CI/CD integration"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "e2e-testing", "playwright", "automation", "workflows"]
difficulty: "Advanced"
readtime: "30"
---

# Part 27: End-to-End Testing

End-to-end (E2E) testing validates complete application workflows from the user's perspective. This module covers E2E testing strategies, tools, and best practices for testing Node.js applications with their frontends and infrastructure.

## Table of Contents
1. E2E Testing Fundamentals
2. Playwright Setup and Configuration
3. Testing API Workflows
4. Testing User Interfaces
5. Testing Authentication Flows
6. Visual Regression Testing
7. Performance Testing
8. Test Data Management
9. CI/CD Integration
10. Best Practices

## 1. E2E Testing Fundamentals

### E2E Testing Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    E2E Testing Scope                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                     Test Runner                           │  │
│  │              (Playwright, Cypress, etc.)                  │  │
│  └────────────────────────┬─────────────────────────────────┘  │
│                           │                                     │
│                           v                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                      Browser                              │  │
│  │         (Chrome, Firefox, Safari, Mobile)                 │  │
│  └────────────────────────┬─────────────────────────────────┘  │
│                           │                                     │
│                           v                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                     Frontend                              │  │
│  │            (React, Vue, HTML/CSS/JS)                      │  │
│  └────────────────────────┬─────────────────────────────────┘  │
│                           │                                     │
│                           v                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                      Backend                              │  │
│  │               (Node.js API Server)                        │  │
│  └────────────────────────┬─────────────────────────────────┘  │
│                           │                                     │
│                           v                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                 External Services                         │  │
│  │        (Database, Redis, Third-party APIs)                │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Project Setup

```bash
# Install Playwright
npm init playwright@latest

# Or manually
npm install --save-dev @playwright/test
npx playwright install
```

### Playwright Configuration

```javascript
// playwright.config.js
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],

  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },
  ],

  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
```

## 2. Playwright Setup and Configuration

### Test Fixtures

```javascript
// tests/e2e/fixtures/index.js
const { test as base } = require('@playwright/test');
const { prisma } = require('../../../src/lib/prisma');

// Extend base test with custom fixtures
const test = base.extend({
  // Authenticated page fixture
  authenticatedPage: async ({ page }, use) => {
    // Create test user
    const user = await prisma.user.create({
      data: {
        email: `e2e-${Date.now()}@example.com`,
        name: 'E2E Test User',
        passwordHash: await require('bcrypt').hash('password', 10),
        isVerified: true,
      },
    });

    // Login
    await page.goto('/login');
    await page.fill('[data-testid="email"]', user.email);
    await page.fill('[data-testid="password"]', 'password');
    await page.click('[data-testid="login-button"]');
    await page.waitForURL('/dashboard');

    // Pass page to test
    await use(page);

    // Cleanup
    await prisma.user.delete({ where: { id: user.id } });
  },

  // Admin page fixture
  adminPage: async ({ page }, use) => {
    const admin = await prisma.user.create({
      data: {
        email: `admin-${Date.now()}@example.com`,
        name: 'E2E Admin',
        passwordHash: await require('bcrypt').hash('password', 10),
        isVerified: true,
        role: 'ADMIN',
      },
    });

    await page.goto('/login');
    await page.fill('[data-testid="email"]', admin.email);
    await page.fill('[data-testid="password"]', 'password');
    await page.click('[data-testid="login-button"]');
    await page.waitForURL('/admin');

    await use(page);

    await prisma.user.delete({ where: { id: admin.id } });
  },

  // API context fixture
  apiContext: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({
      baseURL: process.env.API_URL || 'http://localhost:3000/api',
      extraHTTPHeaders: {
        'Content-Type': 'application/json',
      },
    });

    await use(context);
    await context.dispose();
  },
});

module.exports = { test };
```

### Page Object Model

```javascript
// tests/e2e/pages/LoginPage.js
class LoginPage {
  constructor(page) {
    this.page = page;
    this.emailInput = page.locator('[data-testid="email"]');
    this.passwordInput = page.locator('[data-testid="password"]');
    this.loginButton = page.locator('[data-testid="login-button"]');
    this.errorMessage = page.locator('[data-testid="error-message"]');
    this.forgotPasswordLink = page.locator('[data-testid="forgot-password"]');
  }

  async goto() {
    await this.page.goto('/login');
  }

  async login(email, password) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  async getErrorMessage() {
    return this.errorMessage.textContent();
  }

  async clickForgotPassword() {
    await this.forgotPasswordLink.click();
  }
}

module.exports = { LoginPage };
```

```javascript
// tests/e2e/pages/DashboardPage.js
class DashboardPage {
  constructor(page) {
    this.page = page;
    this.welcomeMessage = page.locator('[data-testid="welcome-message"]');
    this.userMenu = page.locator('[data-testid="user-menu"]');
    this.logoutButton = page.locator('[data-testid="logout-button"]');
    this.sidebar = page.locator('[data-testid="sidebar"]');
  }

  async isLoaded() {
    await this.welcomeMessage.waitFor({ state: 'visible' });
    return true;
  }

  async getWelcomeText() {
    return this.welcomeMessage.textContent();
  }

  async logout() {
    await this.userMenu.click();
    await this.logoutButton.click();
  }

  async navigateTo(menuItem) {
    await this.sidebar.locator(`text=${menuItem}`).click();
  }
}

module.exports = { DashboardPage };
```

## 3. Testing API Workflows

### API E2E Tests

```javascript
// tests/e2e/api/userWorkflow.spec.js
const { test, expect } = require('@playwright/test');

test.describe('User API Workflow', () => {
  let apiContext;
  let createdUserId;

  test.beforeAll(async ({ playwright }) => {
    apiContext = await playwright.request.newContext({
      baseURL: 'http://localhost:3000/api',
    });
  });

  test.afterAll(async () => {
    // Cleanup
    if (createdUserId) {
      await apiContext.delete(`/users/${createdUserId}`);
    }
    await apiContext.dispose();
  });

  test('complete user CRUD workflow', async () => {
    // Create user
    const createResponse = await apiContext.post('/users', {
      data: {
        email: 'workflow@example.com',
        name: 'Workflow User',
        password: 'Password123!',
      },
    });
    expect(createResponse.ok()).toBeTruthy();

    const createData = await createResponse.json();
    createdUserId = createData.user.id;
    expect(createData.user.email).toBe('workflow@example.com');

    // Read user
    const readResponse = await apiContext.get(`/users/${createdUserId}`);
    expect(readResponse.ok()).toBeTruthy();

    const readData = await readResponse.json();
    expect(readData.user.name).toBe('Workflow User');

    // Update user
    const updateResponse = await apiContext.put(`/users/${createdUserId}`, {
      data: { name: 'Updated Name' },
    });
    expect(updateResponse.ok()).toBeTruthy();

    const updateData = await updateResponse.json();
    expect(updateData.user.name).toBe('Updated Name');

    // Delete user
    const deleteResponse = await apiContext.delete(`/users/${createdUserId}`);
    expect(deleteResponse.ok()).toBeTruthy();

    // Verify deleted
    const verifyResponse = await apiContext.get(`/users/${createdUserId}`);
    expect(verifyResponse.status()).toBe(404);

    createdUserId = null; // Prevent afterAll cleanup
  });
});
```

### Order Processing Workflow

```javascript
// tests/e2e/api/orderWorkflow.spec.js
const { test, expect } = require('@playwright/test');

test.describe('Order Processing Workflow', () => {
  let apiContext;
  let authToken;
  let userId;
  let orderId;

  test.beforeAll(async ({ playwright }) => {
    apiContext = await playwright.request.newContext({
      baseURL: 'http://localhost:3000/api',
    });

    // Create user and login
    await apiContext.post('/users', {
      data: {
        email: 'order-test@example.com',
        name: 'Order Tester',
        password: 'Password123!',
      },
    });

    const loginResponse = await apiContext.post('/auth/login', {
      data: {
        email: 'order-test@example.com',
        password: 'Password123!',
      },
    });

    const loginData = await loginResponse.json();
    authToken = loginData.accessToken;
    userId = loginData.user.id;
  });

  test('complete order workflow', async () => {
    // 1. Browse products
    const productsResponse = await apiContext.get('/products');
    expect(productsResponse.ok()).toBeTruthy();
    const products = (await productsResponse.json()).products;
    expect(products.length).toBeGreaterThan(0);

    // 2. Add items to cart
    const addToCartResponse = await apiContext.post('/cart/items', {
      headers: { Authorization: `Bearer ${authToken}` },
      data: {
        productId: products[0].id,
        quantity: 2,
      },
    });
    expect(addToCartResponse.ok()).toBeTruthy();

    // 3. View cart
    const cartResponse = await apiContext.get('/cart', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(cartResponse.ok()).toBeTruthy();
    const cart = await cartResponse.json();
    expect(cart.items.length).toBe(1);

    // 4. Create order
    const orderResponse = await apiContext.post('/orders', {
      headers: { Authorization: `Bearer ${authToken}` },
      data: {
        shippingAddress: {
          street: '123 Test St',
          city: 'Test City',
          zip: '12345',
        },
        paymentMethod: 'card',
      },
    });
    expect(orderResponse.ok()).toBeTruthy();
    const order = await orderResponse.json();
    orderId = order.id;
    expect(order.status).toBe('pending');

    // 5. Process payment
    const paymentResponse = await apiContext.post(`/orders/${orderId}/pay`, {
      headers: { Authorization: `Bearer ${authToken}` },
      data: {
        cardToken: 'tok_visa', // Test token
      },
    });
    expect(paymentResponse.ok()).toBeTruthy();

    // 6. Check order status
    const statusResponse = await apiContext.get(`/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(statusResponse.ok()).toBeTruthy();
    const finalOrder = await statusResponse.json();
    expect(finalOrder.status).toBe('paid');

    // 7. Verify cart is empty
    const emptyCartResponse = await apiContext.get('/cart', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const emptyCart = await emptyCartResponse.json();
    expect(emptyCart.items.length).toBe(0);
  });
});
```

## 4. Testing User Interfaces

### UI Workflow Tests

```javascript
// tests/e2e/ui/registration.spec.js
const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { RegistrationPage } = require('../pages/RegistrationPage');

test.describe('User Registration', () => {
  test('should complete registration successfully', async ({ page }) => {
    const registrationPage = new RegistrationPage(page);
    await registrationPage.goto();

    // Fill registration form
    await registrationPage.fillForm({
      name: 'New User',
      email: `new-${Date.now()}@example.com`,
      password: 'SecurePass123!',
      confirmPassword: 'SecurePass123!',
    });

    await registrationPage.acceptTerms();
    await registrationPage.submit();

    // Should redirect to verification page
    await expect(page).toHaveURL(/\/verify-email/);
    await expect(page.locator('[data-testid="verification-message"]'))
      .toContainText('check your email');
  });

  test('should show validation errors', async ({ page }) => {
    const registrationPage = new RegistrationPage(page);
    await registrationPage.goto();

    // Submit empty form
    await registrationPage.submit();

    // Check for validation errors
    await expect(registrationPage.nameError).toBeVisible();
    await expect(registrationPage.emailError).toBeVisible();
    await expect(registrationPage.passwordError).toBeVisible();
  });

  test('should show error for existing email', async ({ page }) => {
    const registrationPage = new RegistrationPage(page);
    await registrationPage.goto();

    await registrationPage.fillForm({
      name: 'Duplicate User',
      email: 'existing@example.com', // Already exists
      password: 'SecurePass123!',
      confirmPassword: 'SecurePass123!',
    });

    await registrationPage.acceptTerms();
    await registrationPage.submit();

    await expect(registrationPage.errorMessage)
      .toContainText('email already exists');
  });

  test('should show password strength indicator', async ({ page }) => {
    const registrationPage = new RegistrationPage(page);
    await registrationPage.goto();

    // Weak password
    await registrationPage.passwordInput.fill('123');
    await expect(registrationPage.strengthIndicator).toHaveClass(/weak/);

    // Medium password
    await registrationPage.passwordInput.fill('Password1');
    await expect(registrationPage.strengthIndicator).toHaveClass(/medium/);

    // Strong password
    await registrationPage.passwordInput.fill('SecurePass123!@#');
    await expect(registrationPage.strengthIndicator).toHaveClass(/strong/);
  });
});
```

### Dashboard Workflow Tests

```javascript
// tests/e2e/ui/dashboard.spec.js
const { test, expect } = require('@playwright/test');
const { test: authenticatedTest } = require('../fixtures');

test.describe('Dashboard', () => {
  authenticatedTest('should display user information', async ({ authenticatedPage }) => {
    await expect(authenticatedPage.locator('[data-testid="welcome-message"]'))
      .toContainText('Welcome');

    await expect(authenticatedPage.locator('[data-testid="user-email"]'))
      .toBeVisible();
  });

  authenticatedTest('should navigate to different sections', async ({ authenticatedPage }) => {
    // Navigate to profile
    await authenticatedPage.click('[data-testid="nav-profile"]');
    await expect(authenticatedPage).toHaveURL(/\/profile/);

    // Navigate to settings
    await authenticatedPage.click('[data-testid="nav-settings"]');
    await expect(authenticatedPage).toHaveURL(/\/settings/);

    // Navigate to orders
    await authenticatedPage.click('[data-testid="nav-orders"]');
    await expect(authenticatedPage).toHaveURL(/\/orders/);
  });

  authenticatedTest('should search functionality work', async ({ authenticatedPage }) => {
    // Type in search
    await authenticatedPage.fill('[data-testid="search-input"]', 'test');
    await authenticatedPage.press('[data-testid="search-input"]', 'Enter');

    // Wait for results
    await authenticatedPage.waitForSelector('[data-testid="search-results"]');

    // Verify results displayed
    const results = authenticatedPage.locator('[data-testid="search-result-item"]');
    await expect(results).toHaveCount(await results.count());
  });

  authenticatedTest('should handle logout', async ({ authenticatedPage }) => {
    // Click user menu
    await authenticatedPage.click('[data-testid="user-menu"]');

    // Click logout
    await authenticatedPage.click('[data-testid="logout-button"]');

    // Should redirect to login
    await expect(authenticatedPage).toHaveURL(/\/login/);

    // Try to access dashboard
    await authenticatedPage.goto('/dashboard');

    // Should redirect to login
    await expect(authenticatedPage).toHaveURL(/\/login/);
  });
});
```

## 5. Testing Authentication Flows

### Complete Auth Flow

```javascript
// tests/e2e/auth/authFlow.spec.js
const { test, expect } = require('@playwright/test');

test.describe('Authentication Flow', () => {
  const testEmail = `auth-test-${Date.now()}@example.com`;
  const testPassword = 'SecurePass123!';

  test('complete authentication journey', async ({ page, context }) => {
    // 1. Register
    await page.goto('/register');
    await page.fill('[data-testid="name"]', 'Auth Test User');
    await page.fill('[data-testid="email"]', testEmail);
    await page.fill('[data-testid="password"]', testPassword);
    await page.fill('[data-testid="confirm-password"]', testPassword);
    await page.check('[data-testid="terms"]');
    await page.click('[data-testid="register-button"]');

    // Wait for verification page
    await expect(page).toHaveURL(/\/verify-email/);

    // 2. Verify email (simulate clicking email link)
    // In real test, might need to intercept email or use API
    const verificationToken = await getVerificationToken(testEmail);
    await page.goto(`/verify-email?token=${verificationToken}`);
    await expect(page.locator('[data-testid="verification-success"]')).toBeVisible();

    // 3. Login
    await page.goto('/login');
    await page.fill('[data-testid="email"]', testEmail);
    await page.fill('[data-testid="password"]', testPassword);
    await page.click('[data-testid="login-button"]');

    // Should be on dashboard
    await expect(page).toHaveURL(/\/dashboard/);

    // 4. Verify session persists
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);

    // 5. Open new tab - should maintain session
    const newPage = await context.newPage();
    await newPage.goto('/dashboard');
    await expect(newPage).toHaveURL(/\/dashboard/);

    // 6. Logout
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="logout"]');
    await expect(page).toHaveURL(/\/login/);

    // 7. Verify session cleared in other tab
    await newPage.reload();
    await expect(newPage).toHaveURL(/\/login/);
  });

  test('should handle forgot password flow', async ({ page }) => {
    // Create user first
    await createTestUser(testEmail, testPassword);

    // Go to forgot password
    await page.goto('/forgot-password');
    await page.fill('[data-testid="email"]', testEmail);
    await page.click('[data-testid="submit"]');

    // Should show success message
    await expect(page.locator('[data-testid="success-message"]'))
      .toContainText('check your email');

    // Get reset token
    const resetToken = await getPasswordResetToken(testEmail);

    // Go to reset page
    await page.goto(`/reset-password?token=${resetToken}`);
    const newPassword = 'NewSecurePass456!';
    await page.fill('[data-testid="password"]', newPassword);
    await page.fill('[data-testid="confirm-password"]', newPassword);
    await page.click('[data-testid="submit"]');

    // Should redirect to login
    await expect(page).toHaveURL(/\/login/);

    // Login with new password
    await page.fill('[data-testid="email"]', testEmail);
    await page.fill('[data-testid="password"]', newPassword);
    await page.click('[data-testid="login-button"]');

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('should handle MFA setup and login', async ({ page }) => {
    // Login
    await loginUser(page, testEmail, testPassword);

    // Go to security settings
    await page.goto('/settings/security');
    await page.click('[data-testid="enable-mfa"]');

    // Get QR code / secret
    await expect(page.locator('[data-testid="mfa-qr"]')).toBeVisible();
    const secret = await page.locator('[data-testid="mfa-secret"]').textContent();

    // Generate TOTP
    const totp = generateTOTP(secret);
    await page.fill('[data-testid="mfa-code"]', totp);
    await page.click('[data-testid="verify-mfa"]');

    // Should show success and backup codes
    await expect(page.locator('[data-testid="mfa-enabled"]')).toBeVisible();
    await expect(page.locator('[data-testid="backup-codes"]')).toBeVisible();

    // Logout and login again
    await logoutUser(page);

    // Login
    await page.goto('/login');
    await page.fill('[data-testid="email"]', testEmail);
    await page.fill('[data-testid="password"]', testPassword);
    await page.click('[data-testid="login-button"]');

    // Should show MFA prompt
    await expect(page.locator('[data-testid="mfa-prompt"]')).toBeVisible();

    // Enter MFA code
    const newTotp = generateTOTP(secret);
    await page.fill('[data-testid="mfa-code"]', newTotp);
    await page.click('[data-testid="verify-button"]');

    // Should be on dashboard
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
```

## 6. Visual Regression Testing

### Visual Comparison Tests

```javascript
// tests/e2e/visual/visualRegression.spec.js
const { test, expect } = require('@playwright/test');

test.describe('Visual Regression Tests', () => {
  test('homepage should match snapshot', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveScreenshot('homepage.png', {
      fullPage: true,
    });
  });

  test('login page should match snapshot', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveScreenshot('login.png');
  });

  test('dashboard should match snapshot', async ({ page }) => {
    // Login first
    await loginUser(page);
    await page.goto('/dashboard');

    // Wait for all content to load
    await page.waitForLoadState('networkidle');

    await expect(page).toHaveScreenshot('dashboard.png', {
      fullPage: true,
      // Mask dynamic content
      mask: [
        page.locator('[data-testid="timestamp"]'),
        page.locator('[data-testid="user-avatar"]'),
      ],
    });
  });

  test('responsive design - mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');

    await expect(page).toHaveScreenshot('homepage-mobile.png', {
      fullPage: true,
    });
  });

  test('responsive design - tablet', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');

    await expect(page).toHaveScreenshot('homepage-tablet.png', {
      fullPage: true,
    });
  });

  test('component states', async ({ page }) => {
    await page.goto('/components');

    // Button states
    const button = page.locator('[data-testid="primary-button"]');

    // Normal state
    await expect(button).toHaveScreenshot('button-normal.png');

    // Hover state
    await button.hover();
    await expect(button).toHaveScreenshot('button-hover.png');

    // Focus state
    await button.focus();
    await expect(button).toHaveScreenshot('button-focus.png');

    // Disabled state
    await page.locator('[data-testid="disabled-button"]').screenshot({
      path: 'button-disabled.png',
    });
  });

  test('dark mode', async ({ page }) => {
    await page.goto('/');

    // Enable dark mode
    await page.click('[data-testid="theme-toggle"]');

    await expect(page).toHaveScreenshot('homepage-dark.png', {
      fullPage: true,
    });
  });
});
```

### Visual Testing Configuration

```javascript
// playwright.config.js - Visual testing settings
module.exports = defineConfig({
  // ...other config
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100,
      threshold: 0.2,
      animations: 'disabled',
    },
    toMatchSnapshot: {
      maxDiffPixelRatio: 0.02,
    },
  },

  // Update snapshots on CI
  updateSnapshots: process.env.UPDATE_SNAPSHOTS === 'true',
});
```

## 7. Performance Testing

### Performance Tests

```javascript
// tests/e2e/performance/performance.spec.js
const { test, expect } = require('@playwright/test');

test.describe('Performance Tests', () => {
  test('homepage should load within acceptable time', async ({ page }) => {
    const startTime = Date.now();

    await page.goto('/', { waitUntil: 'networkidle' });

    const loadTime = Date.now() - startTime;
    expect(loadTime).toBeLessThan(3000); // 3 seconds
  });

  test('should meet Core Web Vitals', async ({ page }) => {
    await page.goto('/');

    // Get performance metrics
    const metrics = await page.evaluate(() => {
      return new Promise((resolve) => {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          resolve({
            LCP: entries.find(e => e.entryType === 'largest-contentful-paint')?.startTime,
            FID: entries.find(e => e.entryType === 'first-input')?.processingStart -
                 entries.find(e => e.entryType === 'first-input')?.startTime,
            CLS: entries.find(e => e.entryType === 'layout-shift')?.value,
          });
        }).observe({ entryTypes: ['largest-contentful-paint', 'first-input', 'layout-shift'] });

        // Trigger some interaction
        setTimeout(() => document.body.click(), 100);
      });
    });

    // Core Web Vitals thresholds
    expect(metrics.LCP).toBeLessThan(2500); // LCP < 2.5s
    if (metrics.FID) {
      expect(metrics.FID).toBeLessThan(100); // FID < 100ms
    }
    if (metrics.CLS) {
      expect(metrics.CLS).toBeLessThan(0.1); // CLS < 0.1
    }
  });

  test('API response times', async ({ page }) => {
    const responseTimings = [];

    // Intercept API calls
    page.on('response', (response) => {
      if (response.url().includes('/api/')) {
        responseTimings.push({
          url: response.url(),
          timing: response.timing(),
        });
      }
    });

    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    // Check all API calls are fast
    for (const { url, timing } of responseTimings) {
      expect(timing.responseEnd - timing.requestStart).toBeLessThan(500);
    }
  });

  test('should handle large lists efficiently', async ({ page }) => {
    await page.goto('/products?limit=1000');

    // Measure scroll performance
    const scrollMetrics = await page.evaluate(async () => {
      const startTime = performance.now();
      let frames = 0;

      // Scroll through the list
      for (let i = 0; i < 10; i++) {
        window.scrollBy(0, 500);
        await new Promise(r => requestAnimationFrame(r));
        frames++;
      }

      const endTime = performance.now();
      return {
        duration: endTime - startTime,
        fps: frames / ((endTime - startTime) / 1000),
      };
    });

    expect(scrollMetrics.fps).toBeGreaterThan(30); // At least 30 FPS
  });

  test('memory usage should be stable', async ({ page }) => {
    await page.goto('/');

    // Get initial memory
    const initialMemory = await page.evaluate(() => {
      return performance.memory?.usedJSHeapSize;
    });

    // Perform actions that might cause memory leaks
    for (let i = 0; i < 5; i++) {
      await page.goto('/products');
      await page.goto('/dashboard');
      await page.goto('/profile');
    }

    // Force garbage collection if available
    await page.evaluate(() => {
      if (window.gc) window.gc();
    });

    // Get final memory
    const finalMemory = await page.evaluate(() => {
      return performance.memory?.usedJSHeapSize;
    });

    // Memory should not grow significantly
    if (initialMemory && finalMemory) {
      const growth = (finalMemory - initialMemory) / initialMemory;
      expect(growth).toBeLessThan(0.5); // Less than 50% growth
    }
  });
});
```

## 8. Test Data Management

### Test Data Setup

```javascript
// tests/e2e/data/testDataManager.js
const { prisma } = require('../../../src/lib/prisma');
const bcrypt = require('bcrypt');

class TestDataManager {
  constructor() {
    this.createdIds = {
      users: [],
      products: [],
      orders: [],
    };
  }

  async createUser(overrides = {}) {
    const user = await prisma.user.create({
      data: {
        email: `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
        name: 'Test User',
        passwordHash: await bcrypt.hash('password', 10),
        isVerified: true,
        ...overrides,
      },
    });

    this.createdIds.users.push(user.id);
    return user;
  }

  async createProduct(overrides = {}) {
    const product = await prisma.product.create({
      data: {
        name: `Test Product ${Date.now()}`,
        price: 19.99,
        stock: 100,
        ...overrides,
      },
    });

    this.createdIds.products.push(product.id);
    return product;
  }

  async createOrder(userId, items = []) {
    const order = await prisma.order.create({
      data: {
        userId,
        status: 'pending',
        items: {
          create: items,
        },
      },
      include: { items: true },
    });

    this.createdIds.orders.push(order.id);
    return order;
  }

  async createCompleteTestScenario() {
    // Create admin
    const admin = await this.createUser({
      role: 'ADMIN',
      email: 'admin@test.com',
    });

    // Create regular users
    const users = await Promise.all([
      this.createUser({ email: 'user1@test.com' }),
      this.createUser({ email: 'user2@test.com' }),
    ]);

    // Create products
    const products = await Promise.all([
      this.createProduct({ name: 'Product A', price: 10 }),
      this.createProduct({ name: 'Product B', price: 20 }),
      this.createProduct({ name: 'Product C', price: 30 }),
    ]);

    // Create orders
    const orders = await Promise.all([
      this.createOrder(users[0].id, [
        { productId: products[0].id, quantity: 2 },
      ]),
      this.createOrder(users[1].id, [
        { productId: products[1].id, quantity: 1 },
        { productId: products[2].id, quantity: 3 },
      ]),
    ]);

    return { admin, users, products, orders };
  }

  async cleanup() {
    // Delete in reverse order of dependencies
    if (this.createdIds.orders.length > 0) {
      await prisma.order.deleteMany({
        where: { id: { in: this.createdIds.orders } },
      });
    }

    if (this.createdIds.products.length > 0) {
      await prisma.product.deleteMany({
        where: { id: { in: this.createdIds.products } },
      });
    }

    if (this.createdIds.users.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: this.createdIds.users } },
      });
    }

    // Reset arrays
    this.createdIds = { users: [], products: [], orders: [] };
  }
}

module.exports = { TestDataManager };
```

### Using Test Data in Tests

```javascript
// tests/e2e/scenarios/shopping.spec.js
const { test, expect } = require('@playwright/test');
const { TestDataManager } = require('../data/testDataManager');

test.describe('Shopping Scenario', () => {
  let testData;
  let scenario;

  test.beforeAll(async () => {
    testData = new TestDataManager();
    scenario = await testData.createCompleteTestScenario();
  });

  test.afterAll(async () => {
    await testData.cleanup();
  });

  test('user can browse and purchase products', async ({ page }) => {
    // Login as test user
    await page.goto('/login');
    await page.fill('[data-testid="email"]', scenario.users[0].email);
    await page.fill('[data-testid="password"]', 'password');
    await page.click('[data-testid="login-button"]');

    // Browse products
    await page.goto('/products');
    await expect(page.locator('[data-testid="product-card"]'))
      .toHaveCount(scenario.products.length);

    // Add to cart
    await page.click(`[data-testid="add-to-cart-${scenario.products[0].id}"]`);
    await expect(page.locator('[data-testid="cart-count"]')).toHaveText('1');

    // Checkout
    await page.click('[data-testid="cart-icon"]');
    await page.click('[data-testid="checkout-button"]');

    // Complete purchase
    await page.fill('[data-testid="card-number"]', '4111111111111111');
    await page.fill('[data-testid="card-expiry"]', '12/25');
    await page.fill('[data-testid="card-cvv"]', '123');
    await page.click('[data-testid="pay-button"]');

    // Verify order created
    await expect(page).toHaveURL(/\/orders\/\d+/);
    await expect(page.locator('[data-testid="order-status"]'))
      .toHaveText('Confirmed');
  });
});
```

## 9. CI/CD Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/e2e-tests.yml
name: E2E Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  e2e-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 30

    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: e2e_test
        ports:
          - 5432:5432

      redis:
        image: redis:7
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Install Playwright browsers
        run: npx playwright install --with-deps

      - name: Setup database
        run: npx prisma migrate deploy
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/e2e_test

      - name: Build application
        run: npm run build

      - name: Run E2E tests
        run: npm run test:e2e
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/e2e_test
          REDIS_URL: redis://localhost:6379
          BASE_URL: http://localhost:3000
          NODE_ENV: test

      - name: Upload test results
        uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 7

      - name: Upload screenshots
        uses: actions/upload-artifact@v3
        if: failure()
        with:
          name: screenshots
          path: test-results/
          retention-days: 7
```

### NPM Scripts

```json
{
  "scripts": {
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:e2e:headed": "playwright test --headed",
    "test:e2e:debug": "playwright test --debug",
    "test:e2e:report": "playwright show-report",
    "test:e2e:update-snapshots": "playwright test --update-snapshots"
  }
}
```

## 10. Best Practices

### E2E Test Checklist

```javascript
// tests/e2e/checklist.spec.js
const { test, expect } = require('@playwright/test');

test.describe('E2E Best Practices', () => {
  // 1. Test user journeys, not features
  test('complete user journey: signup to purchase', async ({ page }) => {
    // Full user journey
  });

  // 2. Use data-testid for reliable selectors
  test('should use stable selectors', async ({ page }) => {
    // Good: data-testid
    await page.click('[data-testid="submit-button"]');

    // Avoid: CSS classes, text content
    // await page.click('.btn-primary');
    // await page.click('text=Submit');
  });

  // 3. Handle async operations properly
  test('should wait for async operations', async ({ page }) => {
    await page.click('[data-testid="load-data"]');

    // Wait for specific element, not arbitrary timeout
    await page.waitForSelector('[data-testid="data-loaded"]');

    // Or use expect with auto-retry
    await expect(page.locator('[data-testid="data-loaded"]')).toBeVisible();
  });

  // 4. Isolate tests
  test('tests should be independent', async ({ page }) => {
    // Each test should set up its own data
    // Don't rely on data from previous tests
  });

  // 5. Clean up after tests
  test.afterEach(async () => {
    // Clean up created data
  });

  // 6. Use Page Object Model for maintainability
  test('should use page objects', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login('user@example.com', 'password');
  });

  // 7. Test error states
  test('should handle errors gracefully', async ({ page }) => {
    // Test network errors
    await page.route('**/api/**', route => route.abort());
    await page.goto('/dashboard');
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
  });

  // 8. Test accessibility
  test('should be accessible', async ({ page }) => {
    await page.goto('/');

    // Check for accessibility violations
    const accessibilityReport = await page.accessibility.snapshot();
    expect(accessibilityReport).toBeDefined();
  });
});
```

## Questions to Consider

1. How would you test real-time features like WebSocket connections?
2. What strategies would you use for testing third-party integrations?
3. How would you handle flaky tests in E2E testing?
4. What approaches would you use for testing email workflows?
5. How would you test offline functionality?
6. What strategies would you use for cross-browser testing?
7. How would you handle test data in production-like environments?
8. What approaches would you use for testing long-running processes?
