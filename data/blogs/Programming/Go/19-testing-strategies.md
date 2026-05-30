---
title: "Chapter 19: Go Testing Strategies - From Unit Tests to Integration"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming Language"
description: "Master Go testing with unit tests, table-driven tests, mocks, integration tests, and test patterns"
tags: ["go", "golang", "testing", "unit-tests", "integration-tests", "mocks"]
difficulty: "Intermediate"
readtime: "25"
---

# Chapter 19: Go Testing Strategies - From Unit Tests to Integration

Testing is a first-class citizen in Go. The standard library provides excellent testing tools, and the language design encourages testable code. This chapter covers comprehensive testing strategies for production Go applications.

## Introduction

Go's testing philosophy favors simplicity and explicitness. Tests are regular Go code in files ending with `_test.go`. The testing package provides minimal but sufficient primitives that scale from simple unit tests to complex integration scenarios.

## Unit Testing Basics

### Test Structure

```go
package calculator

import "testing"

// Function to test
func Add(a, b int) int {
    return a + b
}

// Basic test
func TestAdd(t *testing.T) {
    result := Add(2, 3)
    expected := 5

    if result != expected {
        t.Errorf("Add(2, 3) = %d; want %d", result, expected)
    }
}

// Using t.Fatal for critical failures
func TestAddCritical(t *testing.T) {
    result := Add(2, 3)
    if result != 5 {
        t.Fatalf("Add(2, 3) = %d; want 5. Cannot continue.", result)
    }

    // More tests that depend on Add working
}

// Subtests for organization
func TestCalculator(t *testing.T) {
    t.Run("addition", func(t *testing.T) {
        if Add(1, 1) != 2 {
            t.Error("1+1 should equal 2")
        }
    })

    t.Run("negative numbers", func(t *testing.T) {
        if Add(-1, 1) != 0 {
            t.Error("-1+1 should equal 0")
        }
    })
}
```

### Table-Driven Tests

```go
package calculator

import "testing"

func TestAddTableDriven(t *testing.T) {
    tests := []struct {
        name     string
        a, b     int
        expected int
    }{
        {"positive numbers", 2, 3, 5},
        {"negative numbers", -2, -3, -5},
        {"mixed signs", -2, 3, 1},
        {"zero", 0, 5, 5},
        {"both zero", 0, 0, 0},
    }

    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            result := Add(tt.a, tt.b)
            if result != tt.expected {
                t.Errorf("Add(%d, %d) = %d; want %d", tt.a, tt.b, result, tt.expected)
            }
        })
    }
}

// With error cases
func TestDivide(t *testing.T) {
    tests := []struct {
        name      string
        a, b      int
        expected  int
        wantError bool
    }{
        {"normal division", 10, 2, 5, false},
        {"division by zero", 10, 0, 0, true},
        {"negative division", -10, 2, -5, false},
    }

    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            result, err := Divide(tt.a, tt.b)

            if tt.wantError {
                if err == nil {
                    t.Errorf("expected error, got nil")
                }
                return
            }

            if err != nil {
                t.Errorf("unexpected error: %v", err)
                return
            }

            if result != tt.expected {
                t.Errorf("Divide(%d, %d) = %d; want %d", tt.a, tt.b, result, tt.expected)
            }
        })
    }
}
```

### Parallel Tests

```go
package mypackage

import (
    "testing"
    "time"
)

func TestParallel(t *testing.T) {
    tests := []struct {
        name  string
        input int
    }{
        {"case1", 1},
        {"case2", 2},
        {"case3", 3},
    }

    for _, tt := range tests {
        tt := tt // Capture range variable
        t.Run(tt.name, func(t *testing.T) {
            t.Parallel() // Run in parallel

            // Simulate slow test
            time.Sleep(time.Second)
            Process(tt.input)
        })
    }
}
```

## Testing HTTP Handlers

### Basic HTTP Testing

```go
package handlers

import (
    "encoding/json"
    "net/http"
    "net/http/httptest"
    "strings"
    "testing"
)

func TestGetUser(t *testing.T) {
    // Create request
    req := httptest.NewRequest("GET", "/users/123", nil)

    // Create response recorder
    rr := httptest.NewRecorder()

    // Create handler and serve
    handler := http.HandlerFunc(GetUserHandler)
    handler.ServeHTTP(rr, req)

    // Check status code
    if rr.Code != http.StatusOK {
        t.Errorf("expected status %d, got %d", http.StatusOK, rr.Code)
    }

    // Check response body
    var user User
    if err := json.Unmarshal(rr.Body.Bytes(), &user); err != nil {
        t.Fatalf("failed to parse response: %v", err)
    }

    if user.ID != "123" {
        t.Errorf("expected user ID 123, got %s", user.ID)
    }
}

func TestCreateUser(t *testing.T) {
    body := `{"name": "John", "email": "john@example.com"}`
    req := httptest.NewRequest("POST", "/users", strings.NewReader(body))
    req.Header.Set("Content-Type", "application/json")

    rr := httptest.NewRecorder()

    handler := http.HandlerFunc(CreateUserHandler)
    handler.ServeHTTP(rr, req)

    if rr.Code != http.StatusCreated {
        t.Errorf("expected status %d, got %d", http.StatusCreated, rr.Code)
    }
}

// Testing with Chi router
func TestChiRouter(t *testing.T) {
    r := chi.NewRouter()
    r.Get("/users/{id}", GetUserHandler)

    req := httptest.NewRequest("GET", "/users/123", nil)
    rr := httptest.NewRecorder()

    r.ServeHTTP(rr, req)

    if rr.Code != http.StatusOK {
        t.Errorf("expected status %d, got %d", http.StatusOK, rr.Code)
    }
}
```

### Testing Middleware

```go
package middleware

import (
    "net/http"
    "net/http/httptest"
    "testing"
)

func TestAuthMiddleware(t *testing.T) {
    tests := []struct {
        name           string
        authHeader     string
        expectedStatus int
    }{
        {"valid token", "Bearer valid-token", http.StatusOK},
        {"missing header", "", http.StatusUnauthorized},
        {"invalid token", "Bearer invalid", http.StatusUnauthorized},
    }

    for _, tt := range tests {
        t.Run(tt.name, func(t *testing.T) {
            // Create a simple handler to wrap
            handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
                w.WriteHeader(http.StatusOK)
            })

            // Wrap with middleware
            wrapped := AuthMiddleware(handler)

            req := httptest.NewRequest("GET", "/protected", nil)
            if tt.authHeader != "" {
                req.Header.Set("Authorization", tt.authHeader)
            }

            rr := httptest.NewRecorder()
            wrapped.ServeHTTP(rr, req)

            if rr.Code != tt.expectedStatus {
                t.Errorf("expected status %d, got %d", tt.expectedStatus, rr.Code)
            }
        })
    }
}
```

## Mocking and Interfaces

### Interface-Based Mocking

```go
package service

import (
    "context"
    "testing"
)

// Interface to mock
type UserRepository interface {
    GetByID(ctx context.Context, id string) (*User, error)
    Create(ctx context.Context, user *User) error
    Update(ctx context.Context, user *User) error
}

// Service using the interface
type UserService struct {
    repo UserRepository
}

func (s *UserService) GetUser(ctx context.Context, id string) (*User, error) {
    return s.repo.GetByID(ctx, id)
}

// Mock implementation
type MockUserRepository struct {
    GetByIDFunc func(ctx context.Context, id string) (*User, error)
    CreateFunc  func(ctx context.Context, user *User) error
    UpdateFunc  func(ctx context.Context, user *User) error
}

func (m *MockUserRepository) GetByID(ctx context.Context, id string) (*User, error) {
    return m.GetByIDFunc(ctx, id)
}

func (m *MockUserRepository) Create(ctx context.Context, user *User) error {
    return m.CreateFunc(ctx, user)
}

func (m *MockUserRepository) Update(ctx context.Context, user *User) error {
    return m.UpdateFunc(ctx, user)
}

// Test using mock
func TestUserService_GetUser(t *testing.T) {
    mockRepo := &MockUserRepository{
        GetByIDFunc: func(ctx context.Context, id string) (*User, error) {
            if id == "123" {
                return &User{ID: "123", Name: "John"}, nil
            }
            return nil, ErrNotFound
        },
    }

    service := &UserService{repo: mockRepo}

    t.Run("existing user", func(t *testing.T) {
        user, err := service.GetUser(context.Background(), "123")
        if err != nil {
            t.Fatalf("unexpected error: %v", err)
        }
        if user.Name != "John" {
            t.Errorf("expected name John, got %s", user.Name)
        }
    })

    t.Run("non-existing user", func(t *testing.T) {
        _, err := service.GetUser(context.Background(), "999")
        if err != ErrNotFound {
            t.Errorf("expected ErrNotFound, got %v", err)
        }
    })
}
```

### Using testify/mock

```go
package service

import (
    "context"
    "testing"

    "github.com/stretchr/testify/assert"
    "github.com/stretchr/testify/mock"
)

// Mock using testify
type MockUserRepo struct {
    mock.Mock
}

func (m *MockUserRepo) GetByID(ctx context.Context, id string) (*User, error) {
    args := m.Called(ctx, id)
    if args.Get(0) == nil {
        return nil, args.Error(1)
    }
    return args.Get(0).(*User), args.Error(1)
}

func (m *MockUserRepo) Create(ctx context.Context, user *User) error {
    args := m.Called(ctx, user)
    return args.Error(0)
}

func TestUserServiceWithTestify(t *testing.T) {
    mockRepo := new(MockUserRepo)

    // Setup expectations
    mockRepo.On("GetByID", mock.Anything, "123").Return(&User{ID: "123", Name: "John"}, nil)
    mockRepo.On("GetByID", mock.Anything, "999").Return(nil, ErrNotFound)

    service := &UserService{repo: mockRepo}

    t.Run("existing user", func(t *testing.T) {
        user, err := service.GetUser(context.Background(), "123")

        assert.NoError(t, err)
        assert.Equal(t, "John", user.Name)
    })

    t.Run("non-existing user", func(t *testing.T) {
        _, err := service.GetUser(context.Background(), "999")

        assert.ErrorIs(t, err, ErrNotFound)
    })

    // Verify expectations were met
    mockRepo.AssertExpectations(t)
}
```

### HTTP Mock Server

```go
package client

import (
    "encoding/json"
    "net/http"
    "net/http/httptest"
    "testing"
)

func TestAPIClient(t *testing.T) {
    // Create mock server
    server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        switch r.URL.Path {
        case "/users/123":
            json.NewEncoder(w).Encode(User{ID: "123", Name: "John"})
        case "/users/999":
            w.WriteHeader(http.StatusNotFound)
        default:
            w.WriteHeader(http.StatusBadRequest)
        }
    }))
    defer server.Close()

    // Create client with mock server URL
    client := NewAPIClient(server.URL)

    t.Run("get existing user", func(t *testing.T) {
        user, err := client.GetUser("123")
        if err != nil {
            t.Fatalf("unexpected error: %v", err)
        }
        if user.Name != "John" {
            t.Errorf("expected John, got %s", user.Name)
        }
    })

    t.Run("get non-existing user", func(t *testing.T) {
        _, err := client.GetUser("999")
        if err == nil {
            t.Error("expected error, got nil")
        }
    })
}
```

## Testing Databases

### Test with Real Database

```go
package repository

import (
    "context"
    "database/sql"
    "testing"

    _ "github.com/lib/pq"
)

var testDB *sql.DB

func TestMain(m *testing.M) {
    // Setup
    var err error
    testDB, err = sql.Open("postgres", "postgres://localhost/testdb?sslmode=disable")
    if err != nil {
        panic(err)
    }

    // Run migrations
    runMigrations(testDB)

    // Run tests
    code := m.Run()

    // Cleanup
    testDB.Close()

    os.Exit(code)
}

func setupTest(t *testing.T) func() {
    // Start transaction
    tx, err := testDB.Begin()
    if err != nil {
        t.Fatal(err)
    }

    // Return cleanup function
    return func() {
        tx.Rollback()
    }
}

func TestUserRepository_Create(t *testing.T) {
    cleanup := setupTest(t)
    defer cleanup()

    repo := NewUserRepository(testDB)
    ctx := context.Background()

    user := &User{Name: "John", Email: "john@example.com"}
    err := repo.Create(ctx, user)

    if err != nil {
        t.Fatalf("failed to create user: %v", err)
    }

    if user.ID == "" {
        t.Error("expected user ID to be set")
    }

    // Verify user was created
    found, err := repo.GetByID(ctx, user.ID)
    if err != nil {
        t.Fatalf("failed to get user: %v", err)
    }

    if found.Name != "John" {
        t.Errorf("expected name John, got %s", found.Name)
    }
}
```

### Using Testcontainers

```go
package repository

import (
    "context"
    "database/sql"
    "testing"

    "github.com/testcontainers/testcontainers-go"
    "github.com/testcontainers/testcontainers-go/wait"
)

func setupPostgres(t *testing.T) (*sql.DB, func()) {
    ctx := context.Background()

    req := testcontainers.ContainerRequest{
        Image:        "postgres:15-alpine",
        ExposedPorts: []string{"5432/tcp"},
        Env: map[string]string{
            "POSTGRES_USER":     "test",
            "POSTGRES_PASSWORD": "test",
            "POSTGRES_DB":       "testdb",
        },
        WaitingFor: wait.ForLog("database system is ready to accept connections"),
    }

    container, err := testcontainers.GenericContainer(ctx, testcontainers.GenericContainerRequest{
        ContainerRequest: req,
        Started:          true,
    })
    if err != nil {
        t.Fatal(err)
    }

    host, _ := container.Host(ctx)
    port, _ := container.MappedPort(ctx, "5432")

    dsn := fmt.Sprintf("postgres://test:test@%s:%s/testdb?sslmode=disable", host, port.Port())
    db, err := sql.Open("postgres", dsn)
    if err != nil {
        t.Fatal(err)
    }

    cleanup := func() {
        db.Close()
        container.Terminate(ctx)
    }

    return db, cleanup
}

func TestWithTestcontainers(t *testing.T) {
    db, cleanup := setupPostgres(t)
    defer cleanup()

    // Run migrations
    runMigrations(db)

    // Test repository
    repo := NewUserRepository(db)
    // ... tests
}
```

## Integration Testing

### API Integration Tests

```go
package integration

import (
    "bytes"
    "encoding/json"
    "net/http"
    "net/http/httptest"
    "testing"

    "myapp/internal/app"
)

func setupApp(t *testing.T) (*httptest.Server, func()) {
    // Create real dependencies
    db := setupTestDB(t)
    cache := setupTestRedis(t)

    // Create app with real dependencies
    application := app.New(db, cache)

    // Create test server
    server := httptest.NewServer(application.Handler())

    cleanup := func() {
        server.Close()
        db.Close()
        cache.Close()
    }

    return server, cleanup
}

func TestUserAPI_Integration(t *testing.T) {
    server, cleanup := setupApp(t)
    defer cleanup()

    client := server.Client()

    t.Run("create and get user", func(t *testing.T) {
        // Create user
        createBody := map[string]string{
            "name":  "John",
            "email": "john@example.com",
        }
        bodyBytes, _ := json.Marshal(createBody)

        resp, err := client.Post(server.URL+"/api/users", "application/json", bytes.NewReader(bodyBytes))
        if err != nil {
            t.Fatal(err)
        }

        if resp.StatusCode != http.StatusCreated {
            t.Errorf("expected status 201, got %d", resp.StatusCode)
        }

        var created User
        json.NewDecoder(resp.Body).Decode(&created)
        resp.Body.Close()

        // Get user
        resp, err = client.Get(server.URL + "/api/users/" + created.ID)
        if err != nil {
            t.Fatal(err)
        }
        defer resp.Body.Close()

        if resp.StatusCode != http.StatusOK {
            t.Errorf("expected status 200, got %d", resp.StatusCode)
        }

        var fetched User
        json.NewDecoder(resp.Body).Decode(&fetched)

        if fetched.Name != "John" {
            t.Errorf("expected name John, got %s", fetched.Name)
        }
    })
}
```

### Testing with Build Tags

```go
// integration_test.go
//go:build integration

package integration

import "testing"

func TestDatabaseIntegration(t *testing.T) {
    // Integration tests that require real database
}
```

```bash
# Run only unit tests
go test ./...

# Run integration tests
go test -tags=integration ./...

# Run all tests
go test -tags=integration ./...
```

## Test Helpers and Fixtures

### Test Helpers

```go
package testutil

import (
    "testing"
)

// Assert helper
func AssertEqual[T comparable](t *testing.T, expected, actual T) {
    t.Helper()
    if expected != actual {
        t.Errorf("expected %v, got %v", expected, actual)
    }
}

func AssertNoError(t *testing.T, err error) {
    t.Helper()
    if err != nil {
        t.Errorf("unexpected error: %v", err)
    }
}

func AssertError(t *testing.T, err error) {
    t.Helper()
    if err == nil {
        t.Error("expected error, got nil")
    }
}

// Fixture helper
type Fixture struct {
    t       *testing.T
    cleanup []func()
}

func NewFixture(t *testing.T) *Fixture {
    return &Fixture{t: t}
}

func (f *Fixture) AddCleanup(fn func()) {
    f.cleanup = append(f.cleanup, fn)
}

func (f *Fixture) Cleanup() {
    for i := len(f.cleanup) - 1; i >= 0; i-- {
        f.cleanup[i]()
    }
}

// Golden file helper
func GoldenFile(t *testing.T, name string, actual []byte) {
    t.Helper()

    golden := filepath.Join("testdata", name+".golden")

    if *update {
        os.WriteFile(golden, actual, 0644)
        return
    }

    expected, err := os.ReadFile(golden)
    if err != nil {
        t.Fatalf("failed to read golden file: %v", err)
    }

    if !bytes.Equal(expected, actual) {
        t.Errorf("output does not match golden file")
    }
}
```

### Test Factories

```go
package testutil

import (
    "time"

    "github.com/google/uuid"
)

type UserFactory struct {
    sequence int
}

func (f *UserFactory) Build() *User {
    f.sequence++
    return &User{
        ID:        uuid.New().String(),
        Name:      fmt.Sprintf("User %d", f.sequence),
        Email:     fmt.Sprintf("user%d@example.com", f.sequence),
        CreatedAt: time.Now(),
    }
}

func (f *UserFactory) BuildWithName(name string) *User {
    user := f.Build()
    user.Name = name
    return user
}

func (f *UserFactory) BuildN(n int) []*User {
    users := make([]*User, n)
    for i := 0; i < n; i++ {
        users[i] = f.Build()
    }
    return users
}

// Usage
func TestWithFactory(t *testing.T) {
    factory := &UserFactory{}

    user := factory.Build()
    // user.Name = "User 1", user.Email = "user1@example.com"

    admin := factory.BuildWithName("Admin")
    // admin.Name = "Admin", admin.Email = "user2@example.com"
}
```

## Code Coverage

### Running Coverage

```bash
# Generate coverage report
go test -coverprofile=coverage.out ./...

# View coverage in terminal
go tool cover -func=coverage.out

# Generate HTML report
go tool cover -html=coverage.out -o coverage.html

# Coverage with race detection
go test -race -coverprofile=coverage.out ./...
```

### Coverage Requirements

```go
package main

import (
    "os/exec"
    "strconv"
    "strings"
    "testing"
)

func TestCoverageRequirement(t *testing.T) {
    out, err := exec.Command("go", "test", "-cover", "./...").Output()
    if err != nil {
        t.Fatal(err)
    }

    // Parse coverage percentage
    output := string(out)
    for _, line := range strings.Split(output, "\n") {
        if strings.Contains(line, "coverage:") {
            parts := strings.Split(line, "coverage:")
            if len(parts) > 1 {
                pctStr := strings.TrimSpace(strings.Split(parts[1], "%")[0])
                pct, _ := strconv.ParseFloat(pctStr, 64)

                if pct < 80.0 {
                    t.Errorf("coverage %v%% is below required 80%%", pct)
                }
            }
        }
    }
}
```

## Fuzzing

### Basic Fuzzing

```go
package parser

import "testing"

func FuzzParse(f *testing.F) {
    // Add seed corpus
    f.Add("hello world")
    f.Add("special!@#$chars")
    f.Add("")
    f.Add("unicode: 日本語")

    f.Fuzz(func(t *testing.T, input string) {
        result, err := Parse(input)

        // Check invariants
        if err == nil && result == nil {
            t.Error("expected non-nil result when no error")
        }

        // Check for panics (automatic)
    })
}

func FuzzJSON(f *testing.F) {
    f.Add([]byte(`{"name": "test"}`))
    f.Add([]byte(`[]`))
    f.Add([]byte(`null`))

    f.Fuzz(func(t *testing.T, data []byte) {
        var v interface{}
        if err := json.Unmarshal(data, &v); err != nil {
            return // Invalid JSON is expected
        }

        // Re-encode and verify
        encoded, err := json.Marshal(v)
        if err != nil {
            t.Errorf("failed to re-encode: %v", err)
        }

        var v2 interface{}
        if err := json.Unmarshal(encoded, &v2); err != nil {
            t.Errorf("failed to decode re-encoded data: %v", err)
        }
    })
}
```

### Running Fuzz Tests

```bash
# Run fuzz test
go test -fuzz=FuzzParse -fuzztime=30s

# Run with specific corpus
go test -fuzz=FuzzParse -fuzztime=30s ./...

# Check coverage of corpus
go test -fuzz=FuzzParse -fuzztime=0 -v
```

## Summary

Effective testing in Go requires:

1. **Table-driven tests**: Organize multiple test cases cleanly
2. **Interface-based mocking**: Design for testability
3. **HTTP testing**: Use httptest for handler testing
4. **Database testing**: Use transactions or containers for isolation
5. **Integration tests**: Test the full stack with build tags
6. **Coverage**: Aim for meaningful coverage, not 100%
7. **Fuzzing**: Find edge cases automatically

## Questions to Consider

1. How do you balance unit tests versus integration tests?
2. What is your strategy for testing time-dependent code?
3. How do you test concurrent code effectively?
4. What is your approach to testing external service dependencies?
5. How do you maintain test data and fixtures?
