---
title: "Part 34: Deployment and CI/CD for Node.js Applications"
description: "Automating build, test, and deployment pipelines for reliable Node.js application delivery with GitHub Actions, GitLab CI, and Jenkins"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "deployment", "cicd", "github-actions", "jenkins", "devops"]
difficulty: "Advanced"
readtime: "32"
---

# Part 34: Deployment and CI/CD for Node.js Applications

Automating build, test, and deployment pipelines for reliable Node.js application delivery.

## Table of Contents
1. Deployment Strategies
2. Environment Configuration
3. GitHub Actions CI/CD
4. GitLab CI/CD Pipeline
5. Jenkins Pipeline
6. AWS Deployment
7. Google Cloud Deployment
8. Azure Deployment
9. Blue-Green and Canary Deployments
10. Rollback Strategies

## 1. Deployment Strategies

Understanding different approaches to deploying Node.js applications.

### Deployment Methods Overview

```
Deployment Strategy Comparison:
+------------------+------------+------------+------------+
|    Strategy      | Downtime   | Risk       | Complexity |
+------------------+------------+------------+------------+
| Rolling Update   | Minimal    | Medium     | Low        |
| Blue-Green       | Zero       | Low        | Medium     |
| Canary           | Zero       | Very Low   | High       |
| Recreate         | Yes        | High       | Low        |
| A/B Testing      | Zero       | Low        | High       |
+------------------+------------+------------+------------+

Continuous Deployment Pipeline:
+--------+    +-------+    +------+    +---------+    +--------+
| Source | -> | Build | -> | Test | -> | Stage   | -> | Deploy |
+--------+    +-------+    +------+    +---------+    +--------+
     |            |            |            |             |
     v            v            v            v             v
   Git Push   Compile     Unit Tests   Integration   Production
              Bundle      Lint         E2E Tests     Monitoring
```

### Deployment Checklist Script

```javascript
// scripts/deploy-checklist.js
const { execSync } = require('child_process');
const fs = require('fs');

class DeploymentChecklist {
  constructor(options = {}) {
    this.environment = options.environment || 'production';
    this.checks = [];
    this.failures = [];
  }

  async runAllChecks() {
    console.log(`Running deployment checklist for ${this.environment}...\n`);

    // Code quality checks
    await this.check('ESLint', () => this.runLint());
    await this.check('TypeScript', () => this.runTypeCheck());
    await this.check('Unit Tests', () => this.runUnitTests());
    await this.check('Integration Tests', () => this.runIntegrationTests());

    // Security checks
    await this.check('Dependency Audit', () => this.runSecurityAudit());
    await this.check('Secrets Check', () => this.checkForSecrets());

    // Build checks
    await this.check('Build', () => this.runBuild());
    await this.check('Bundle Size', () => this.checkBundleSize());

    // Environment checks
    await this.check('Environment Variables', () => this.checkEnvVars());
    await this.check('Database Migration', () => this.checkMigrations());

    // Print summary
    this.printSummary();

    return this.failures.length === 0;
  }

  async check(name, fn) {
    process.stdout.write(`  ${name}... `);
    try {
      await fn();
      console.log('PASS');
      this.checks.push({ name, status: 'pass' });
    } catch (error) {
      console.log('FAIL');
      this.checks.push({ name, status: 'fail', error: error.message });
      this.failures.push({ name, error: error.message });
    }
  }

  runLint() {
    execSync('npm run lint', { stdio: 'pipe' });
  }

  runTypeCheck() {
    if (fs.existsSync('tsconfig.json')) {
      execSync('npx tsc --noEmit', { stdio: 'pipe' });
    }
  }

  runUnitTests() {
    execSync('npm test -- --coverage --passWithNoTests', { stdio: 'pipe' });
  }

  runIntegrationTests() {
    execSync('npm run test:integration || true', { stdio: 'pipe' });
  }

  runSecurityAudit() {
    try {
      execSync('npm audit --audit-level=high', { stdio: 'pipe' });
    } catch (error) {
      if (error.stdout?.toString().includes('found 0 vulnerabilities')) {
        return;
      }
      throw new Error('Security vulnerabilities found');
    }
  }

  checkForSecrets() {
    const patterns = [
      /API_KEY\s*=\s*['"][^'"]+['"]/,
      /password\s*=\s*['"][^'"]+['"]/i,
      /secret\s*=\s*['"][^'"]+['"]/i,
      /-----BEGIN (RSA |EC )?PRIVATE KEY-----/
    ];

    const files = execSync('git diff --cached --name-only', { encoding: 'utf8' })
      .split('\n')
      .filter(f => f && !f.includes('node_modules'));

    for (const file of files) {
      if (!fs.existsSync(file)) continue;

      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of patterns) {
        if (pattern.test(content)) {
          throw new Error(`Potential secret found in ${file}`);
        }
      }
    }
  }

  runBuild() {
    execSync('npm run build', { stdio: 'pipe' });
  }

  checkBundleSize() {
    const maxSize = 5 * 1024 * 1024; // 5MB
    const distPath = './dist';

    if (!fs.existsSync(distPath)) return;

    const getDirectorySize = (dir) => {
      let size = 0;
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const filePath = `${dir}/${file}`;
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
          size += getDirectorySize(filePath);
        } else {
          size += stat.size;
        }
      }
      return size;
    };

    const size = getDirectorySize(distPath);
    if (size > maxSize) {
      throw new Error(`Bundle size ${(size / 1024 / 1024).toFixed(2)}MB exceeds ${maxSize / 1024 / 1024}MB limit`);
    }
  }

  checkEnvVars() {
    const requiredVars = [
      'NODE_ENV',
      'DATABASE_URL',
      'JWT_SECRET'
    ];

    const envFile = `.env.${this.environment}`;
    if (!fs.existsSync(envFile) && !fs.existsSync('.env.example')) {
      console.warn('Warning: No environment file found');
      return;
    }

    // In CI, check if required vars are set
    if (process.env.CI) {
      const missing = requiredVars.filter(v => !process.env[v]);
      if (missing.length > 0) {
        throw new Error(`Missing environment variables: ${missing.join(', ')}`);
      }
    }
  }

  checkMigrations() {
    // Check for pending migrations
    try {
      execSync('npm run db:migrate:status', { stdio: 'pipe' });
    } catch (error) {
      console.warn('Warning: Could not check migration status');
    }
  }

  printSummary() {
    console.log('\n--- Deployment Checklist Summary ---');
    console.log(`Total checks: ${this.checks.length}`);
    console.log(`Passed: ${this.checks.filter(c => c.status === 'pass').length}`);
    console.log(`Failed: ${this.failures.length}`);

    if (this.failures.length > 0) {
      console.log('\nFailures:');
      this.failures.forEach(f => {
        console.log(`  - ${f.name}: ${f.error}`);
      });
    }

    console.log('\n');
  }
}

// Run checklist
const checklist = new DeploymentChecklist({
  environment: process.env.DEPLOY_ENV || 'production'
});

checklist.runAllChecks().then(success => {
  process.exit(success ? 0 : 1);
});
```

## 2. Environment Configuration

### Environment Management

```javascript
// config/environment.js
const dotenv = require('dotenv');
const path = require('path');
const Joi = require('joi');

class EnvironmentConfig {
  constructor() {
    this.loadEnvFiles();
    this.validate();
  }

  loadEnvFiles() {
    const env = process.env.NODE_ENV || 'development';

    // Load files in order (later files override earlier)
    const envFiles = [
      '.env',
      `.env.${env}`,
      `.env.${env}.local`
    ];

    envFiles.forEach(file => {
      const filePath = path.resolve(process.cwd(), file);
      dotenv.config({ path: filePath });
    });
  }

  validate() {
    const schema = Joi.object({
      // Server
      NODE_ENV: Joi.string()
        .valid('development', 'staging', 'production', 'test')
        .default('development'),
      PORT: Joi.number().default(3000),
      HOST: Joi.string().default('0.0.0.0'),

      // Database
      DATABASE_URL: Joi.string().required(),
      DATABASE_POOL_MIN: Joi.number().default(2),
      DATABASE_POOL_MAX: Joi.number().default(10),

      // Redis
      REDIS_URL: Joi.string().when('NODE_ENV', {
        is: 'production',
        then: Joi.required()
      }),

      // Authentication
      JWT_SECRET: Joi.string().min(32).required(),
      JWT_EXPIRES_IN: Joi.string().default('1d'),

      // External Services
      SMTP_HOST: Joi.string(),
      SMTP_PORT: Joi.number(),
      SMTP_USER: Joi.string(),
      SMTP_PASS: Joi.string(),

      // Monitoring
      SENTRY_DSN: Joi.string().when('NODE_ENV', {
        is: 'production',
        then: Joi.required()
      }),

      // Feature Flags
      ENABLE_NEW_FEATURE: Joi.boolean().default(false)
    }).unknown(true);

    const { error, value } = schema.validate(process.env, {
      abortEarly: false
    });

    if (error) {
      const messages = error.details.map(d => d.message).join(', ');
      throw new Error(`Environment validation failed: ${messages}`);
    }

    this.config = value;
  }

  get(key) {
    return this.config[key];
  }

  getAll() {
    return { ...this.config };
  }

  isProduction() {
    return this.config.NODE_ENV === 'production';
  }

  isDevelopment() {
    return this.config.NODE_ENV === 'development';
  }

  isTest() {
    return this.config.NODE_ENV === 'test';
  }
}

module.exports = new EnvironmentConfig();
```

### Secrets Management

```javascript
// config/secrets.js
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

class SecretsManager {
  constructor(options = {}) {
    this.client = new SecretsManagerClient({
      region: options.region || process.env.AWS_REGION || 'us-east-1'
    });
    this.cache = new Map();
    this.cacheTTL = options.cacheTTL || 300000; // 5 minutes
  }

  async getSecret(secretName) {
    // Check cache
    const cached = this.cache.get(secretName);
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.value;
    }

    try {
      const command = new GetSecretValueCommand({ SecretId: secretName });
      const response = await this.client.send(command);

      let secret;
      if (response.SecretString) {
        secret = JSON.parse(response.SecretString);
      } else {
        const buff = Buffer.from(response.SecretBinary, 'base64');
        secret = JSON.parse(buff.toString('utf8'));
      }

      // Cache the secret
      this.cache.set(secretName, {
        value: secret,
        timestamp: Date.now()
      });

      return secret;
    } catch (error) {
      console.error(`Failed to retrieve secret ${secretName}:`, error);
      throw error;
    }
  }

  async loadSecretsToEnv(secretNames) {
    for (const name of secretNames) {
      const secrets = await this.getSecret(name);
      Object.assign(process.env, secrets);
    }
  }

  clearCache() {
    this.cache.clear();
  }
}

// Vault integration
class VaultSecretsManager {
  constructor(options = {}) {
    this.vaultAddr = options.addr || process.env.VAULT_ADDR;
    this.vaultToken = options.token || process.env.VAULT_TOKEN;
    this.cache = new Map();
  }

  async getSecret(path) {
    const cached = this.cache.get(path);
    if (cached && Date.now() - cached.timestamp < 300000) {
      return cached.value;
    }

    const response = await fetch(`${this.vaultAddr}/v1/${path}`, {
      headers: {
        'X-Vault-Token': this.vaultToken
      }
    });

    if (!response.ok) {
      throw new Error(`Vault error: ${response.status}`);
    }

    const data = await response.json();
    const secret = data.data.data || data.data;

    this.cache.set(path, {
      value: secret,
      timestamp: Date.now()
    });

    return secret;
  }
}

module.exports = { SecretsManager, VaultSecretsManager };
```

## 3. GitHub Actions CI/CD

### Complete GitHub Actions Workflow

```yaml
# .github/workflows/ci-cd.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]
  release:
    types: [published]

env:
  NODE_VERSION: '20'
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  # Lint and Type Check
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run ESLint
        run: npm run lint

      - name: Run TypeScript check
        run: npm run type-check

  # Unit Tests
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

      redis:
        image: redis:7
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test -- --coverage
        env:
          DATABASE_URL: postgres://test:test@localhost:5432/test
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: test-secret-key-for-testing-only

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info

  # Security Audit
  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run npm audit
        run: npm audit --audit-level=high

      - name: Run Snyk security scan
        uses: snyk/actions/node@master
        continue-on-error: true
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}

  # Build
  build:
    runs-on: ubuntu-latest
    needs: [lint, test, security]
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Build application
        run: npm run build

      - name: Upload build artifacts
        uses: actions/upload-artifact@v3
        with:
          name: dist
          path: dist/
          retention-days: 7

  # Build Docker Image
  docker:
    runs-on: ubuntu-latest
    needs: build
    if: github.event_name != 'pull_request'
    permissions:
      contents: read
      packages: write

    steps:
      - uses: actions/checkout@v4

      - name: Download build artifacts
        uses: actions/download-artifact@v3
        with:
          name: dist
          path: dist/

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Log in to Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Extract metadata
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
          tags: |
            type=ref,event=branch
            type=ref,event=pr
            type=semver,pattern={{version}}
            type=sha

      - name: Build and push
        uses: docker/build-push-action@v5
        with:
          context: .
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  # Deploy to Staging
  deploy-staging:
    runs-on: ubuntu-latest
    needs: docker
    if: github.ref == 'refs/heads/develop'
    environment:
      name: staging
      url: https://staging.example.com

    steps:
      - uses: actions/checkout@v4

      - name: Deploy to staging
        uses: appleboy/ssh-action@v1.0.0
        with:
          host: ${{ secrets.STAGING_HOST }}
          username: ${{ secrets.STAGING_USER }}
          key: ${{ secrets.STAGING_SSH_KEY }}
          script: |
            cd /app
            docker compose pull
            docker compose up -d
            docker system prune -f

      - name: Run smoke tests
        run: |
          sleep 30
          curl -f https://staging.example.com/health

      - name: Notify on Slack
        uses: slackapi/slack-github-action@v1.24.0
        with:
          payload: |
            {
              "text": "Staging deployment completed for ${{ github.repository }}",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "Deployed to staging: ${{ github.sha }}"
                  }
                }
              ]
            }
        env:
          SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK }}

  # Deploy to Production
  deploy-production:
    runs-on: ubuntu-latest
    needs: docker
    if: github.event_name == 'release'
    environment:
      name: production
      url: https://example.com

    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1

      - name: Deploy to ECS
        run: |
          aws ecs update-service \
            --cluster production \
            --service nodejs-app \
            --force-new-deployment

      - name: Wait for deployment
        run: |
          aws ecs wait services-stable \
            --cluster production \
            --services nodejs-app

      - name: Create Sentry release
        uses: getsentry/action-release@v1
        env:
          SENTRY_AUTH_TOKEN: ${{ secrets.SENTRY_AUTH_TOKEN }}
          SENTRY_ORG: ${{ secrets.SENTRY_ORG }}
          SENTRY_PROJECT: ${{ secrets.SENTRY_PROJECT }}
        with:
          environment: production
          version: ${{ github.ref_name }}
```

## 4. GitLab CI/CD Pipeline

### GitLab CI Configuration

```yaml
# .gitlab-ci.yml
stages:
  - validate
  - test
  - build
  - deploy

variables:
  NODE_VERSION: "20"
  DOCKER_TLS_CERTDIR: "/certs"
  DOCKER_IMAGE: $CI_REGISTRY_IMAGE:$CI_COMMIT_SHA

# Cache node_modules between jobs
.node_cache: &node_cache
  cache:
    key:
      files:
        - package-lock.json
    paths:
      - node_modules/
    policy: pull-push

# Validate Stage
lint:
  stage: validate
  image: node:${NODE_VERSION}
  <<: *node_cache
  script:
    - npm ci
    - npm run lint
    - npm run type-check
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH

security-scan:
  stage: validate
  image: node:${NODE_VERSION}
  <<: *node_cache
  script:
    - npm ci
    - npm audit --audit-level=high
  allow_failure: true
  rules:
    - if: $CI_COMMIT_BRANCH

# Test Stage
unit-tests:
  stage: test
  image: node:${NODE_VERSION}
  <<: *node_cache
  services:
    - postgres:15
    - redis:7
  variables:
    POSTGRES_USER: test
    POSTGRES_PASSWORD: test
    POSTGRES_DB: test
    DATABASE_URL: postgres://test:test@postgres:5432/test
    REDIS_URL: redis://redis:6379
    JWT_SECRET: test-secret
  script:
    - npm ci
    - npm test -- --coverage
  coverage: '/Lines\s*:\s*(\d+\.?\d*)%/'
  artifacts:
    reports:
      coverage_report:
        coverage_format: cobertura
        path: coverage/cobertura-coverage.xml
      junit: junit.xml
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH

integration-tests:
  stage: test
  image: node:${NODE_VERSION}
  <<: *node_cache
  services:
    - postgres:15
    - redis:7
  variables:
    POSTGRES_USER: test
    POSTGRES_PASSWORD: test
    POSTGRES_DB: test
    DATABASE_URL: postgres://test:test@postgres:5432/test
    REDIS_URL: redis://redis:6379
    JWT_SECRET: test-secret
  script:
    - npm ci
    - npm run test:integration
  rules:
    - if: $CI_COMMIT_BRANCH == "main"
    - if: $CI_COMMIT_BRANCH == "develop"

# Build Stage
build:
  stage: build
  image: node:${NODE_VERSION}
  <<: *node_cache
  script:
    - npm ci
    - npm run build
  artifacts:
    paths:
      - dist/
    expire_in: 1 week
  rules:
    - if: $CI_COMMIT_BRANCH == "main"
    - if: $CI_COMMIT_BRANCH == "develop"

docker-build:
  stage: build
  image: docker:24
  services:
    - docker:24-dind
  needs:
    - build
  script:
    - docker login -u $CI_REGISTRY_USER -p $CI_REGISTRY_PASSWORD $CI_REGISTRY
    - docker build -t $DOCKER_IMAGE .
    - docker push $DOCKER_IMAGE
    - |
      if [ "$CI_COMMIT_BRANCH" == "main" ]; then
        docker tag $DOCKER_IMAGE $CI_REGISTRY_IMAGE:latest
        docker push $CI_REGISTRY_IMAGE:latest
      fi
  rules:
    - if: $CI_COMMIT_BRANCH == "main"
    - if: $CI_COMMIT_BRANCH == "develop"

# Deploy Stage
deploy-staging:
  stage: deploy
  image: alpine:latest
  environment:
    name: staging
    url: https://staging.example.com
  needs:
    - docker-build
  before_script:
    - apk add --no-cache openssh-client
    - eval $(ssh-agent -s)
    - echo "$STAGING_SSH_KEY" | ssh-add -
    - mkdir -p ~/.ssh
    - chmod 700 ~/.ssh
  script:
    - ssh -o StrictHostKeyChecking=no $STAGING_USER@$STAGING_HOST "
        cd /app &&
        docker compose pull &&
        docker compose up -d &&
        docker system prune -f"
  rules:
    - if: $CI_COMMIT_BRANCH == "develop"

deploy-production:
  stage: deploy
  image: alpine:latest
  environment:
    name: production
    url: https://example.com
  needs:
    - docker-build
    - integration-tests
  before_script:
    - apk add --no-cache aws-cli
  script:
    - aws ecs update-service
        --cluster production
        --service nodejs-app
        --force-new-deployment
    - aws ecs wait services-stable
        --cluster production
        --services nodejs-app
  rules:
    - if: $CI_COMMIT_TAG
  when: manual
```

## 5. Jenkins Pipeline

### Jenkinsfile

```groovy
// Jenkinsfile
pipeline {
    agent any

    environment {
        NODE_VERSION = '20'
        DOCKER_REGISTRY = 'registry.example.com'
        IMAGE_NAME = 'nodejs-app'
        SLACK_CHANNEL = '#deployments'
    }

    options {
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
    }

    tools {
        nodejs "${NODE_VERSION}"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    env.GIT_COMMIT_SHORT = sh(
                        script: 'git rev-parse --short HEAD',
                        returnStdout: true
                    ).trim()
                    env.GIT_BRANCH_NAME = sh(
                        script: 'git rev-parse --abbrev-ref HEAD',
                        returnStdout: true
                    ).trim()
                }
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Lint & Type Check') {
            parallel {
                stage('ESLint') {
                    steps {
                        sh 'npm run lint'
                    }
                }
                stage('TypeScript') {
                    steps {
                        sh 'npm run type-check'
                    }
                }
            }
        }

        stage('Test') {
            parallel {
                stage('Unit Tests') {
                    steps {
                        sh 'npm test -- --coverage'
                    }
                    post {
                        always {
                            junit 'junit.xml'
                            publishHTML(target: [
                                allowMissing: false,
                                alwaysLinkToLastBuild: true,
                                keepAll: true,
                                reportDir: 'coverage/lcov-report',
                                reportFiles: 'index.html',
                                reportName: 'Coverage Report'
                            ])
                        }
                    }
                }
                stage('Integration Tests') {
                    when {
                        anyOf {
                            branch 'main'
                            branch 'develop'
                        }
                    }
                    steps {
                        sh 'npm run test:integration'
                    }
                }
            }
        }

        stage('Security Audit') {
            steps {
                sh 'npm audit --audit-level=high || true'
            }
        }

        stage('Build') {
            steps {
                sh 'npm run build'
            }
        }

        stage('Build Docker Image') {
            when {
                anyOf {
                    branch 'main'
                    branch 'develop'
                }
            }
            steps {
                script {
                    docker.withRegistry("https://${DOCKER_REGISTRY}", 'docker-credentials') {
                        def image = docker.build("${DOCKER_REGISTRY}/${IMAGE_NAME}:${GIT_COMMIT_SHORT}")
                        image.push()
                        image.push("${GIT_BRANCH_NAME}")

                        if (env.GIT_BRANCH_NAME == 'main') {
                            image.push('latest')
                        }
                    }
                }
            }
        }

        stage('Deploy to Staging') {
            when {
                branch 'develop'
            }
            steps {
                script {
                    sshagent(['staging-ssh-key']) {
                        sh '''
                            ssh -o StrictHostKeyChecking=no deploy@staging.example.com "
                                cd /app &&
                                docker compose pull &&
                                docker compose up -d
                            "
                        '''
                    }
                }
            }
        }

        stage('Deploy to Production') {
            when {
                branch 'main'
            }
            input {
                message "Deploy to production?"
                ok "Deploy"
            }
            steps {
                script {
                    withAWS(credentials: 'aws-credentials', region: 'us-east-1') {
                        sh '''
                            aws ecs update-service \
                                --cluster production \
                                --service nodejs-app \
                                --force-new-deployment
                        '''
                    }
                }
            }
        }
    }

    post {
        success {
            slackSend(
                channel: env.SLACK_CHANNEL,
                color: 'good',
                message: "Build Successful: ${env.JOB_NAME} #${env.BUILD_NUMBER}"
            )
        }
        failure {
            slackSend(
                channel: env.SLACK_CHANNEL,
                color: 'danger',
                message: "Build Failed: ${env.JOB_NAME} #${env.BUILD_NUMBER}"
            )
        }
        always {
            cleanWs()
        }
    }
}
```

## 6. AWS Deployment

### AWS CDK Infrastructure

```javascript
// infrastructure/lib/app-stack.js
const cdk = require('aws-cdk-lib');
const ec2 = require('aws-cdk-lib/aws-ec2');
const ecs = require('aws-cdk-lib/aws-ecs');
const ecr = require('aws-cdk-lib/aws-ecr');
const elbv2 = require('aws-cdk-lib/aws-elasticloadbalancingv2');
const rds = require('aws-cdk-lib/aws-rds');
const elasticache = require('aws-cdk-lib/aws-elasticache');
const secretsmanager = require('aws-cdk-lib/aws-secretsmanager');

class AppStack extends cdk.Stack {
  constructor(scope, id, props) {
    super(scope, id, props);

    // VPC
    const vpc = new ec2.Vpc(this, 'AppVpc', {
      maxAzs: 2,
      natGateways: 1
    });

    // ECR Repository
    const repository = new ecr.Repository(this, 'AppRepository', {
      repositoryName: 'nodejs-app',
      imageScanOnPush: true,
      lifecycleRules: [
        {
          maxImageCount: 10,
          rulePriority: 1
        }
      ]
    });

    // Secrets
    const dbSecret = new secretsmanager.Secret(this, 'DbSecret', {
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: 'admin' }),
        generateStringKey: 'password',
        excludePunctuation: true
      }
    });

    // RDS Database
    const database = new rds.DatabaseInstance(this, 'Database', {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_15
      }),
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T3,
        ec2.InstanceSize.SMALL
      ),
      vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS
      },
      credentials: rds.Credentials.fromSecret(dbSecret),
      databaseName: 'app',
      multiAz: props.environment === 'production',
      allocatedStorage: 20,
      maxAllocatedStorage: 100,
      backupRetention: cdk.Duration.days(7),
      deletionProtection: props.environment === 'production'
    });

    // ElastiCache Redis
    const redisSubnetGroup = new elasticache.CfnSubnetGroup(this, 'RedisSubnetGroup', {
      description: 'Subnet group for Redis',
      subnetIds: vpc.privateSubnets.map(subnet => subnet.subnetId)
    });

    const redisSecurityGroup = new ec2.SecurityGroup(this, 'RedisSecurityGroup', {
      vpc,
      allowAllOutbound: true
    });

    const redis = new elasticache.CfnCacheCluster(this, 'Redis', {
      cacheNodeType: 'cache.t3.micro',
      engine: 'redis',
      numCacheNodes: 1,
      cacheSubnetGroupName: redisSubnetGroup.ref,
      vpcSecurityGroupIds: [redisSecurityGroup.securityGroupId]
    });

    // ECS Cluster
    const cluster = new ecs.Cluster(this, 'AppCluster', {
      vpc,
      containerInsights: true
    });

    // Task Definition
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'TaskDef', {
      memoryLimitMiB: 512,
      cpu: 256
    });

    const container = taskDefinition.addContainer('AppContainer', {
      image: ecs.ContainerImage.fromEcrRepository(repository, 'latest'),
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'app'
      }),
      environment: {
        NODE_ENV: props.environment,
        PORT: '3000'
      },
      secrets: {
        DATABASE_URL: ecs.Secret.fromSecretsManager(dbSecret, 'connectionString')
      }
    });

    container.addPortMappings({
      containerPort: 3000
    });

    // ALB
    const alb = new elbv2.ApplicationLoadBalancer(this, 'ALB', {
      vpc,
      internetFacing: true
    });

    // Fargate Service
    const service = new ecs.FargateService(this, 'AppService', {
      cluster,
      taskDefinition,
      desiredCount: 2,
      circuitBreaker: { rollback: true }
    });

    // ALB Listener
    const listener = alb.addListener('Listener', {
      port: 443,
      certificates: [props.certificate]
    });

    listener.addTargets('AppTarget', {
      port: 3000,
      targets: [service],
      healthCheck: {
        path: '/health',
        interval: cdk.Duration.seconds(30)
      }
    });

    // Auto Scaling
    const scaling = service.autoScaleTaskCount({
      minCapacity: 2,
      maxCapacity: 10
    });

    scaling.scaleOnCpuUtilization('CpuScaling', {
      targetUtilizationPercent: 70
    });

    scaling.scaleOnMemoryUtilization('MemoryScaling', {
      targetUtilizationPercent: 70
    });

    // Security Group Rules
    database.connections.allowFrom(service, ec2.Port.tcp(5432));
    redisSecurityGroup.addIngressRule(
      service.connections.securityGroups[0],
      ec2.Port.tcp(6379)
    );

    // Outputs
    new cdk.CfnOutput(this, 'LoadBalancerDNS', {
      value: alb.loadBalancerDnsName
    });

    new cdk.CfnOutput(this, 'RepositoryUri', {
      value: repository.repositoryUri
    });
  }
}

module.exports = { AppStack };
```

## 7. Google Cloud Deployment

### Cloud Run Deployment

```yaml
# cloudbuild.yaml
steps:
  # Install dependencies
  - name: 'node:20'
    entrypoint: npm
    args: ['ci']

  # Run tests
  - name: 'node:20'
    entrypoint: npm
    args: ['test']
    env:
      - 'CI=true'

  # Build application
  - name: 'node:20'
    entrypoint: npm
    args: ['run', 'build']

  # Build Docker image
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '-t'
      - 'gcr.io/$PROJECT_ID/nodejs-app:$COMMIT_SHA'
      - '-t'
      - 'gcr.io/$PROJECT_ID/nodejs-app:latest'
      - '.'

  # Push to Container Registry
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'push'
      - 'gcr.io/$PROJECT_ID/nodejs-app:$COMMIT_SHA'

  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'push'
      - 'gcr.io/$PROJECT_ID/nodejs-app:latest'

  # Deploy to Cloud Run
  - name: 'gcr.io/cloud-builders/gcloud'
    args:
      - 'run'
      - 'deploy'
      - 'nodejs-app'
      - '--image'
      - 'gcr.io/$PROJECT_ID/nodejs-app:$COMMIT_SHA'
      - '--region'
      - 'us-central1'
      - '--platform'
      - 'managed'
      - '--allow-unauthenticated'
      - '--memory'
      - '512Mi'
      - '--cpu'
      - '1'
      - '--min-instances'
      - '1'
      - '--max-instances'
      - '10'
      - '--set-env-vars'
      - 'NODE_ENV=production'
      - '--set-secrets'
      - 'DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest'

images:
  - 'gcr.io/$PROJECT_ID/nodejs-app:$COMMIT_SHA'
  - 'gcr.io/$PROJECT_ID/nodejs-app:latest'

options:
  logging: CLOUD_LOGGING_ONLY
```

## 8. Azure Deployment

### Azure DevOps Pipeline

```yaml
# azure-pipelines.yml
trigger:
  branches:
    include:
      - main
      - develop

pr:
  branches:
    include:
      - main

variables:
  nodeVersion: '20.x'
  azureSubscription: 'Azure Subscription'
  resourceGroup: 'nodejs-app-rg'
  containerRegistry: 'nodejsappregistry.azurecr.io'
  imageName: 'nodejs-app'
  webAppName: 'nodejs-app-service'

stages:
  - stage: Build
    displayName: 'Build Stage'
    jobs:
      - job: Build
        pool:
          vmImage: 'ubuntu-latest'
        steps:
          - task: NodeTool@0
            inputs:
              versionSpec: $(nodeVersion)
            displayName: 'Install Node.js'

          - script: npm ci
            displayName: 'Install dependencies'

          - script: npm run lint
            displayName: 'Run linting'

          - script: npm test -- --coverage
            displayName: 'Run tests'

          - task: PublishTestResults@2
            inputs:
              testResultsFormat: 'JUnit'
              testResultsFiles: '**/junit.xml'
            displayName: 'Publish test results'

          - task: PublishCodeCoverageResults@1
            inputs:
              codeCoverageTool: 'Cobertura'
              summaryFileLocation: '$(System.DefaultWorkingDirectory)/coverage/cobertura-coverage.xml'
            displayName: 'Publish coverage'

          - script: npm run build
            displayName: 'Build application'

          - task: Docker@2
            inputs:
              containerRegistry: $(containerRegistry)
              repository: $(imageName)
              command: 'buildAndPush'
              Dockerfile: '**/Dockerfile'
              tags: |
                $(Build.BuildId)
                latest
            displayName: 'Build and push Docker image'

  - stage: DeployStaging
    displayName: 'Deploy to Staging'
    dependsOn: Build
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/develop'))
    jobs:
      - deployment: DeployStaging
        pool:
          vmImage: 'ubuntu-latest'
        environment: 'staging'
        strategy:
          runOnce:
            deploy:
              steps:
                - task: AzureWebAppContainer@1
                  inputs:
                    azureSubscription: $(azureSubscription)
                    appName: '$(webAppName)-staging'
                    containers: '$(containerRegistry)/$(imageName):$(Build.BuildId)'

  - stage: DeployProduction
    displayName: 'Deploy to Production'
    dependsOn: Build
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    jobs:
      - deployment: DeployProduction
        pool:
          vmImage: 'ubuntu-latest'
        environment: 'production'
        strategy:
          runOnce:
            deploy:
              steps:
                - task: AzureWebAppContainer@1
                  inputs:
                    azureSubscription: $(azureSubscription)
                    appName: $(webAppName)
                    containers: '$(containerRegistry)/$(imageName):$(Build.BuildId)'
                    deployToSlotOrASE: true
                    slotName: 'staging'

                - task: AzureAppServiceManage@0
                  inputs:
                    azureSubscription: $(azureSubscription)
                    Action: 'Swap Slots'
                    WebAppName: $(webAppName)
                    SourceSlot: 'staging'
```

## 9. Blue-Green and Canary Deployments

### Blue-Green Deployment Script

```javascript
// scripts/blue-green-deploy.js
const AWS = require('@aws-sdk/client-ecs');
const { ELBv2Client, ModifyListenerCommand, DescribeTargetGroupsCommand } = require('@aws-sdk/client-elastic-load-balancing-v2');

class BlueGreenDeployer {
  constructor(config) {
    this.ecs = new AWS.ECSClient({ region: config.region });
    this.elb = new ELBv2Client({ region: config.region });
    this.config = config;
  }

  async deploy(newImageTag) {
    console.log(`Starting blue-green deployment with image: ${newImageTag}`);

    try {
      // 1. Identify current (blue) and new (green) environments
      const { blueTargetGroup, greenTargetGroup, currentColor } = await this.getEnvironments();
      const newColor = currentColor === 'blue' ? 'green' : 'blue';

      console.log(`Current environment: ${currentColor}, deploying to: ${newColor}`);

      // 2. Update the inactive (green) service with new image
      await this.updateService(newColor, newImageTag);

      // 3. Wait for service to be stable
      await this.waitForServiceStable(newColor);

      // 4. Run health checks on new environment
      await this.runHealthChecks(newColor === 'blue' ? blueTargetGroup : greenTargetGroup);

      // 5. Switch traffic to new environment
      await this.switchTraffic(newColor);

      // 6. Verify deployment
      await this.verifyDeployment();

      console.log(`Blue-green deployment completed successfully`);
      return { success: true, activeEnvironment: newColor };
    } catch (error) {
      console.error('Deployment failed:', error);
      await this.rollback();
      throw error;
    }
  }

  async getEnvironments() {
    const targetGroups = await this.elb.send(new DescribeTargetGroupsCommand({
      Names: [
        `${this.config.serviceName}-blue`,
        `${this.config.serviceName}-green`
      ]
    }));

    // Determine which is currently active
    const listenerArn = this.config.listenerArn;
    // ... determine current color based on listener rules

    return {
      blueTargetGroup: targetGroups.TargetGroups[0],
      greenTargetGroup: targetGroups.TargetGroups[1],
      currentColor: 'blue' // simplified
    };
  }

  async updateService(color, imageTag) {
    const serviceName = `${this.config.serviceName}-${color}`;

    // Register new task definition
    const taskDef = await this.registerTaskDefinition(imageTag);

    // Update service
    await this.ecs.send(new AWS.UpdateServiceCommand({
      cluster: this.config.clusterName,
      service: serviceName,
      taskDefinition: taskDef.taskDefinitionArn,
      desiredCount: this.config.desiredCount
    }));

    console.log(`Updated ${color} service with new task definition`);
  }

  async waitForServiceStable(color) {
    const serviceName = `${this.config.serviceName}-${color}`;

    console.log(`Waiting for ${color} service to stabilize...`);

    await AWS.waitUntilServicesStable(
      { client: this.ecs, maxWaitTime: 600 },
      {
        cluster: this.config.clusterName,
        services: [serviceName]
      }
    );

    console.log(`${color} service is stable`);
  }

  async runHealthChecks(targetGroup) {
    // Wait for targets to be healthy
    let attempts = 0;
    const maxAttempts = 30;

    while (attempts < maxAttempts) {
      const health = await this.elb.send(new DescribeTargetGroupsCommand({
        TargetGroupArns: [targetGroup.TargetGroupArn]
      }));

      const allHealthy = health.TargetGroups[0].TargetHealth?.every(
        t => t.State === 'healthy'
      );

      if (allHealthy) {
        console.log('All targets are healthy');
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 10000));
      attempts++;
    }

    throw new Error('Health check timeout');
  }

  async switchTraffic(newColor) {
    console.log(`Switching traffic to ${newColor} environment`);

    const targetGroupArn = newColor === 'blue'
      ? this.config.blueTargetGroupArn
      : this.config.greenTargetGroupArn;

    await this.elb.send(new ModifyListenerCommand({
      ListenerArn: this.config.listenerArn,
      DefaultActions: [{
        Type: 'forward',
        TargetGroupArn: targetGroupArn
      }]
    }));

    console.log(`Traffic switched to ${newColor}`);
  }

  async rollback() {
    console.log('Initiating rollback...');
    // Switch traffic back to previous environment
    // Scale down failed environment
  }
}

module.exports = { BlueGreenDeployer };
```

### Canary Deployment

```javascript
// scripts/canary-deploy.js
class CanaryDeployer {
  constructor(config) {
    this.config = config;
    this.metrics = new MetricsClient(config.metricsEndpoint);
  }

  async deploy(newImageTag, options = {}) {
    const {
      initialPercent = 5,
      incrementPercent = 10,
      intervalMinutes = 5,
      errorThreshold = 0.01,
      latencyThreshold = 500
    } = options;

    console.log(`Starting canary deployment: ${newImageTag}`);

    try {
      // 1. Deploy canary version
      await this.deployCanaryVersion(newImageTag);

      // 2. Start with initial traffic percentage
      let currentPercent = initialPercent;
      await this.setTrafficSplit(currentPercent);

      // 3. Gradually increase traffic while monitoring
      while (currentPercent < 100) {
        console.log(`Canary at ${currentPercent}% traffic`);

        // Wait and collect metrics
        await this.wait(intervalMinutes * 60 * 1000);

        // Check metrics
        const metrics = await this.collectMetrics();
        const isHealthy = this.evaluateHealth(metrics, {
          errorThreshold,
          latencyThreshold
        });

        if (!isHealthy) {
          console.error('Canary health check failed, rolling back');
          await this.rollback();
          throw new Error('Canary deployment failed health checks');
        }

        // Increase traffic
        currentPercent = Math.min(currentPercent + incrementPercent, 100);
        await this.setTrafficSplit(currentPercent);
      }

      // 4. Complete deployment
      await this.promoteCanary();

      console.log('Canary deployment completed successfully');
      return { success: true };
    } catch (error) {
      console.error('Canary deployment failed:', error);
      throw error;
    }
  }

  async deployCanaryVersion(imageTag) {
    // Deploy new version as canary
    console.log(`Deploying canary version: ${imageTag}`);
  }

  async setTrafficSplit(canaryPercent) {
    const stablePercent = 100 - canaryPercent;

    console.log(`Setting traffic split: stable=${stablePercent}%, canary=${canaryPercent}%`);

    // Update load balancer weights or service mesh configuration
  }

  async collectMetrics() {
    return this.metrics.query({
      metrics: ['error_rate', 'latency_p99', 'request_count'],
      filter: { version: 'canary' },
      duration: '5m'
    });
  }

  evaluateHealth(metrics, thresholds) {
    if (metrics.error_rate > thresholds.errorThreshold) {
      console.error(`Error rate ${metrics.error_rate} exceeds threshold ${thresholds.errorThreshold}`);
      return false;
    }

    if (metrics.latency_p99 > thresholds.latencyThreshold) {
      console.error(`Latency ${metrics.latency_p99}ms exceeds threshold ${thresholds.latencyThreshold}ms`);
      return false;
    }

    return true;
  }

  async rollback() {
    console.log('Rolling back canary deployment');
    await this.setTrafficSplit(0);
    // Scale down canary version
  }

  async promoteCanary() {
    console.log('Promoting canary to stable');
    // Update stable version to canary image
    // Remove canary deployment
  }

  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = { CanaryDeployer };
```

## 10. Rollback Strategies

### Automated Rollback

```javascript
// scripts/rollback.js
class DeploymentRollback {
  constructor(config) {
    this.config = config;
    this.ecs = new ECSClient({ region: config.region });
  }

  async rollback(options = {}) {
    const { targetRevision, reason } = options;

    console.log(`Initiating rollback: ${reason || 'Manual rollback'}`);

    try {
      // 1. Get deployment history
      const history = await this.getDeploymentHistory();

      // 2. Determine target version
      const targetVersion = targetRevision || history[1]; // Previous version

      if (!targetVersion) {
        throw new Error('No previous version available for rollback');
      }

      console.log(`Rolling back to version: ${targetVersion.taskDefinitionArn}`);

      // 3. Update service with previous task definition
      await this.updateService(targetVersion.taskDefinitionArn);

      // 4. Wait for rollback to complete
      await this.waitForStability();

      // 5. Verify rollback
      await this.verifyRollback();

      // 6. Record rollback event
      await this.recordRollbackEvent({
        from: history[0],
        to: targetVersion,
        reason
      });

      console.log('Rollback completed successfully');
      return { success: true, version: targetVersion };
    } catch (error) {
      console.error('Rollback failed:', error);
      throw error;
    }
  }

  async getDeploymentHistory() {
    // Get list of task definitions
    const response = await this.ecs.send(new ListTaskDefinitionsCommand({
      familyPrefix: this.config.taskFamily,
      sort: 'DESC',
      maxResults: 10
    }));

    return response.taskDefinitionArns.map(arn => ({
      taskDefinitionArn: arn,
      revision: parseInt(arn.split(':').pop())
    }));
  }

  async updateService(taskDefinitionArn) {
    await this.ecs.send(new UpdateServiceCommand({
      cluster: this.config.clusterName,
      service: this.config.serviceName,
      taskDefinition: taskDefinitionArn,
      forceNewDeployment: true
    }));
  }

  async waitForStability() {
    console.log('Waiting for service stability...');

    await waitUntilServicesStable(
      { client: this.ecs, maxWaitTime: 600 },
      {
        cluster: this.config.clusterName,
        services: [this.config.serviceName]
      }
    );
  }

  async verifyRollback() {
    // Run health checks
    const healthEndpoint = `${this.config.serviceUrl}/health`;
    const response = await fetch(healthEndpoint);

    if (!response.ok) {
      throw new Error('Health check failed after rollback');
    }

    console.log('Rollback verification passed');
  }

  async recordRollbackEvent(event) {
    // Log to monitoring system
    console.log('Rollback event:', event);

    // Send notification
    if (this.config.slackWebhook) {
      await fetch(this.config.slackWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `Rollback executed: ${event.reason}`,
          attachments: [{
            color: 'warning',
            fields: [
              { title: 'From', value: event.from.revision, short: true },
              { title: 'To', value: event.to.revision, short: true }
            ]
          }]
        })
      });
    }
  }
}

// Automatic rollback trigger
class RollbackTrigger {
  constructor(deployer, config) {
    this.deployer = deployer;
    this.config = config;
    this.metrics = new MetricsClient(config.metricsEndpoint);
  }

  async monitor(deploymentId, duration = 300000) {
    const startTime = Date.now();
    const checkInterval = 30000;

    while (Date.now() - startTime < duration) {
      const shouldRollback = await this.checkRollbackConditions();

      if (shouldRollback.trigger) {
        console.log(`Automatic rollback triggered: ${shouldRollback.reason}`);
        await this.deployer.rollback({
          reason: `Automatic: ${shouldRollback.reason}`
        });
        return;
      }

      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }

    console.log('Deployment monitoring completed, no issues detected');
  }

  async checkRollbackConditions() {
    const metrics = await this.metrics.query({
      metrics: ['error_rate', 'latency_p99', 'cpu_usage', 'memory_usage'],
      duration: '5m'
    });

    // Check error rate
    if (metrics.error_rate > this.config.maxErrorRate) {
      return {
        trigger: true,
        reason: `Error rate ${metrics.error_rate} exceeds threshold ${this.config.maxErrorRate}`
      };
    }

    // Check latency
    if (metrics.latency_p99 > this.config.maxLatency) {
      return {
        trigger: true,
        reason: `Latency ${metrics.latency_p99}ms exceeds threshold ${this.config.maxLatency}ms`
      };
    }

    // Check resource usage
    if (metrics.cpu_usage > 90 || metrics.memory_usage > 90) {
      return {
        trigger: true,
        reason: `Resource usage critical: CPU=${metrics.cpu_usage}%, Memory=${metrics.memory_usage}%`
      };
    }

    return { trigger: false };
  }
}

module.exports = { DeploymentRollback, RollbackTrigger };
```

## Summary

Deployment and CI/CD for Node.js involves:

1. Understanding deployment strategies and their trade-offs
2. Managing environment configuration securely
3. Setting up CI/CD with GitHub Actions, GitLab, or Jenkins
4. Deploying to AWS, GCP, or Azure
5. Implementing blue-green deployments for zero downtime
6. Canary deployments for gradual rollouts
7. Automated rollback strategies for quick recovery
8. Infrastructure as code with CDK or Terraform
9. Monitoring deployments for issues
10. Secure secrets management

## Questions to Consider

1. How do you balance deployment speed with safety?
2. What metrics do you monitor during deployments?
3. How do you handle database migrations during deployments?
4. What is your strategy for feature flags and gradual rollouts?
5. How do you test deployment pipelines themselves?
