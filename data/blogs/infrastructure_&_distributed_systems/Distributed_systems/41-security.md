---
title: "Security in Distributed Systems - Protecting the Extended Surface"
description: "Authentication, authorization, mTLS, zero trust, secrets management, encryption, and distributed security with complete implementations."
topic: "distributed-systems"
category: "system-design"
difficulty: "expert"
tags: ["security", "zero-trust", "mtls", "distributed-security", "encryption", "authentication"]
date: "2024-03-13"
author: "DevSwiftTools"
readtime: "55"
---

# Part 41: Security in Distributed Systems - Protecting the Extended Surface

*"A distributed system is not more secure because its components are spread across machines it's less secure, because each connection, each service, each protocol is another surface for attack. Security in distributed systems requires thinking about trust, identity, and protection at every layer."*

---

## 🔥 The Problem

Our e-commerce platform has grown to 150 microservices across three cloud regions. Last month, an attacker compromised a logging service through a vulnerable dependency. From there, they moved laterally through the internal network, eventually accessing our payment service. They exfiltrated 2.3 million customer records including credit card numbers. The breach cost us $45 million in fines, remediation, and lost business.

**The core security challenges we face**:

1. **Expanded attack surface**: 150 services means 150 potential entry points, each with its own dependencies and vulnerabilities
2. **Implicit trust**: Services communicate over internal networks assuming they're safe they're not
3. **Secrets sprawl**: API keys, database passwords, and certificates are scattered across configuration files and environment variables
4. **Identity confusion**: When Service A calls Service B, B doesn't verify A's identity or authority
5. **Unencrypted internal traffic**: Data flows between services in plaintext on "trusted" networks
6. **Missing audit trails**: We couldn't trace how the attacker moved through our systems
7. **Compliance gaps**: GDPR, PCI-DSS, and SOC2 requirements aren't consistently enforced

The traditional perimeter security model fails in distributed systems. We need security built into every layer.

---

## 💡 Inspiration

Security in distributed systems has evolved from perimeter defense to zero-trust architectures.

**The castle-and-moat model** dominated early network security. Build strong walls (firewalls), control the drawbridge (VPN), and trust everyone inside. This model assumed internal networks were safe.

**Google's BeyondCorp** (2014) challenged this assumption. After the Aurora attacks in 2009, Google rebuilt their security around zero trust: no network is trusted, every request is authenticated and authorized, and access decisions are based on device state and user identity, not network location.

**NIST's Zero Trust Architecture** (2020) formalized these principles:
- Verify explicitly: Always authenticate and authorize based on all available data points
- Use least-privilege access: Limit access to what's needed, just-in-time
- Assume breach: Minimize blast radius, segment access, verify end-to-end encryption

**Service meshes** (Istio, Linkerd) emerged to implement zero-trust patterns in microservices. They automatically provide mTLS, policy enforcement, and observability without changing application code.

**SPIFFE/SPIRE** (2017) created a standard for service identity in dynamic environments. Services get cryptographic identities that work across platforms, enabling consistent authentication regardless of where services run.

**HashiCorp Vault** (2015) pioneered secrets management as a dedicated concern, providing secure storage, dynamic secrets, and encryption as a service.

---

## 🛠️ The Solution

We'll build a comprehensive security framework covering authentication, authorization, secrets management, and audit logging.

### Core Components Overview

| Component | Purpose | Key Feature |
|-----------|---------|-------------|
| **IdentityProvider** | Service and user authentication | mTLS, JWT, SPIFFE |
| **AuthorizationService** | Policy-based access control | RBAC, ABAC, OPA integration |
| **SecretsManager** | Secure secrets storage | Dynamic secrets, rotation |
| **EncryptionService** | Data encryption | Key management, envelope encryption |
| **AuditLogger** | Security event logging | Tamper-proof, queryable |
| **ThreatDetector** | Anomaly detection | Rate limiting, behavior analysis |

---

## 🔍 Detailed Explanation

### The Identity Provider

We start with a comprehensive identity provider that supports service-to-service authentication via mTLS and user authentication via JWT.

```go
package security

import (
    "context"
    "crypto/rand"
    "crypto/rsa"
    "crypto/tls"
    "crypto/x509"
    "crypto/x509/pkix"
    "encoding/base64"
    "encoding/json"
    "encoding/pem"
    "fmt"
    "math/big"
    "net/http"
    "strings"
    "sync"
    "time"

    "github.com/golang-jwt/jwt/v5"
)

// Identity represents an authenticated entity (service or user)
type Identity struct {
    ID          string
    Type        IdentityType
    Name        string
    Namespace   string
    Attributes  map[string]string
    Permissions []string
    ValidFrom   time.Time
    ValidUntil  time.Time
    Certificate *x509.Certificate
}

type IdentityType string

const (
    IdentityService IdentityType = "service"
    IdentityUser    IdentityType = "user"
    IdentityDevice  IdentityType = "device"
)

// SPIFFE ID format: spiffe://trust-domain/path
type SPIFFEID struct {
    TrustDomain string
    Path        string
}

func (s SPIFFEID) String() string {
    return fmt.Sprintf("spiffe://%s%s", s.TrustDomain, s.Path)
}

// IdentityProvider manages identities and authentication
type IdentityProvider struct {
    trustDomain     string
    rootCA          *x509.Certificate
    rootKey         *rsa.PrivateKey
    signingKey      *rsa.PrivateKey
    issuedCerts     map[string]*IssuedCertificate
    revokedCerts    map[string]time.Time
    certValidityMax time.Duration
    mu              sync.RWMutex

    // JWT configuration
    jwtIssuer       string
    jwtValidityMax  time.Duration
}

// IssuedCertificate tracks an issued certificate
type IssuedCertificate struct {
    SerialNumber    *big.Int
    SPIFFEID        SPIFFEID
    Certificate     *x509.Certificate
    IssuedAt        time.Time
    ExpiresAt       time.Time
    RenewalCount    int
}

// CertificateRequest contains parameters for certificate issuance
type CertificateRequest struct {
    ServiceName     string
    Namespace       string
    DNSNames        []string
    IPAddresses     []string
    Validity        time.Duration
}

// JWTClaims contains custom JWT claims
type JWTClaims struct {
    jwt.RegisteredClaims
    UserID      string            `json:"uid,omitempty"`
    ServiceID   string            `json:"sid,omitempty"`
    Roles       []string          `json:"roles,omitempty"`
    Permissions []string          `json:"perms,omitempty"`
    Attributes  map[string]string `json:"attrs,omitempty"`
    IdentityType IdentityType     `json:"type"`
}

func NewIdentityProvider(trustDomain string) (*IdentityProvider, error) {
    // Generate root CA
    rootKey, err := rsa.GenerateKey(rand.Reader, 4096)
    if err != nil {
        return nil, fmt.Errorf("failed to generate root key: %w", err)
    }

    rootCA, err := generateRootCA(rootKey, trustDomain)
    if err != nil {
        return nil, fmt.Errorf("failed to generate root CA: %w", err)
    }

    // Generate signing key for JWTs
    signingKey, err := rsa.GenerateKey(rand.Reader, 2048)
    if err != nil {
        return nil, fmt.Errorf("failed to generate signing key: %w", err)
    }

    return &IdentityProvider{
        trustDomain:     trustDomain,
        rootCA:          rootCA,
        rootKey:         rootKey,
        signingKey:      signingKey,
        issuedCerts:     make(map[string]*IssuedCertificate),
        revokedCerts:    make(map[string]time.Time),
        certValidityMax: 24 * time.Hour,
        jwtIssuer:       trustDomain,
        jwtValidityMax:  1 * time.Hour,
    }, nil
}

func generateRootCA(key *rsa.PrivateKey, trustDomain string) (*x509.Certificate, error) {
    serialNumber, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 128))

    template := &x509.Certificate{
        SerialNumber: serialNumber,
        Subject: pkix.Name{
            Organization: []string{trustDomain},
            CommonName:   fmt.Sprintf("%s Root CA", trustDomain),
        },
        NotBefore:             time.Now(),
        NotAfter:              time.Now().Add(10 * 365 * 24 * time.Hour),
        KeyUsage:              x509.KeyUsageCertSign | x509.KeyUsageCRLSign,
        BasicConstraintsValid: true,
        IsCA:                  true,
        MaxPathLen:            2,
    }

    certBytes, err := x509.CreateCertificate(rand.Reader, template, template, &key.PublicKey, key)
    if err != nil {
        return nil, err
    }

    return x509.ParseCertificate(certBytes)
}

// IssueServiceCertificate issues a certificate for a service
func (ip *IdentityProvider) IssueServiceCertificate(ctx context.Context, req CertificateRequest) (*tls.Certificate, error) {
    ip.mu.Lock()
    defer ip.mu.Unlock()

    // Create SPIFFE ID
    spiffeID := SPIFFEID{
        TrustDomain: ip.trustDomain,
        Path:        fmt.Sprintf("/ns/%s/sa/%s", req.Namespace, req.ServiceName),
    }

    // Generate key pair for service
    serviceKey, err := rsa.GenerateKey(rand.Reader, 2048)
    if err != nil {
        return nil, fmt.Errorf("failed to generate service key: %w", err)
    }

    // Generate serial number
    serialNumber, _ := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 128))

    // Determine validity
    validity := req.Validity
    if validity > ip.certValidityMax {
        validity = ip.certValidityMax
    }

    now := time.Now()
    template := &x509.Certificate{
        SerialNumber: serialNumber,
        Subject: pkix.Name{
            Organization: []string{ip.trustDomain},
            CommonName:   req.ServiceName,
        },
        NotBefore:   now,
        NotAfter:    now.Add(validity),
        KeyUsage:    x509.KeyUsageKeyEncipherment | x509.KeyUsageDigitalSignature,
        ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth, x509.ExtKeyUsageClientAuth},

        // SPIFFE specific
        URIs: []*url.URL{
            {Scheme: "spiffe", Host: ip.trustDomain, Path: spiffeID.Path},
        },
    }

    // Add DNS names and IPs
    for _, dns := range req.DNSNames {
        template.DNSNames = append(template.DNSNames, dns)
    }

    // Sign with root CA
    certBytes, err := x509.CreateCertificate(rand.Reader, template, ip.rootCA, &serviceKey.PublicKey, ip.rootKey)
    if err != nil {
        return nil, fmt.Errorf("failed to create certificate: %w", err)
    }

    cert, err := x509.ParseCertificate(certBytes)
    if err != nil {
        return nil, err
    }

    // Track issued certificate
    ip.issuedCerts[spiffeID.String()] = &IssuedCertificate{
        SerialNumber: serialNumber,
        SPIFFEID:     spiffeID,
        Certificate:  cert,
        IssuedAt:     now,
        ExpiresAt:    now.Add(validity),
    }

    // Create TLS certificate
    certPEM := pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: certBytes})
    keyPEM := pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(serviceKey)})

    tlsCert, err := tls.X509KeyPair(certPEM, keyPEM)
    if err != nil {
        return nil, err
    }

    return &tlsCert, nil
}

// VerifyServiceIdentity verifies a service's identity from TLS connection
func (ip *IdentityProvider) VerifyServiceIdentity(conn *tls.ConnectionState) (*Identity, error) {
    if len(conn.PeerCertificates) == 0 {
        return nil, fmt.Errorf("no peer certificate")
    }

    cert := conn.PeerCertificates[0]

    // Verify certificate chain
    opts := x509.VerifyOptions{
        Roots:       x509.NewCertPool(),
        CurrentTime: time.Now(),
        KeyUsages:   []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth},
    }
    opts.Roots.AddCert(ip.rootCA)

    if _, err := cert.Verify(opts); err != nil {
        return nil, fmt.Errorf("certificate verification failed: %w", err)
    }

    // Check revocation
    ip.mu.RLock()
    if _, revoked := ip.revokedCerts[cert.SerialNumber.String()]; revoked {
        ip.mu.RUnlock()
        return nil, fmt.Errorf("certificate has been revoked")
    }
    ip.mu.RUnlock()

    // Extract SPIFFE ID
    var spiffeID string
    for _, uri := range cert.URIs {
        if uri.Scheme == "spiffe" {
            spiffeID = uri.String()
            break
        }
    }

    // Parse SPIFFE ID to extract namespace and service
    parts := strings.Split(spiffeID, "/")
    var namespace, serviceName string
    for i, part := range parts {
        if part == "ns" && i+1 < len(parts) {
            namespace = parts[i+1]
        }
        if part == "sa" && i+1 < len(parts) {
            serviceName = parts[i+1]
        }
    }

    return &Identity{
        ID:          spiffeID,
        Type:        IdentityService,
        Name:        serviceName,
        Namespace:   namespace,
        ValidFrom:   cert.NotBefore,
        ValidUntil:  cert.NotAfter,
        Certificate: cert,
    }, nil
}

// IssueJWT issues a JWT token for a user or service
func (ip *IdentityProvider) IssueJWT(ctx context.Context, identity *Identity, validity time.Duration) (string, error) {
    if validity > ip.jwtValidityMax {
        validity = ip.jwtValidityMax
    }

    now := time.Now()
    claims := JWTClaims{
        RegisteredClaims: jwt.RegisteredClaims{
            Issuer:    ip.jwtIssuer,
            Subject:   identity.ID,
            ExpiresAt: jwt.NewNumericDate(now.Add(validity)),
            IssuedAt:  jwt.NewNumericDate(now),
            NotBefore: jwt.NewNumericDate(now),
            ID:        generateRandomID(),
        },
        Permissions:  identity.Permissions,
        Attributes:   identity.Attributes,
        IdentityType: identity.Type,
    }

    if identity.Type == IdentityUser {
        claims.UserID = identity.ID
    } else {
        claims.ServiceID = identity.ID
    }

    token := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
    return token.SignedString(ip.signingKey)
}

// VerifyJWT verifies and parses a JWT token
func (ip *IdentityProvider) VerifyJWT(tokenString string) (*Identity, error) {
    token, err := jwt.ParseWithClaims(tokenString, &JWTClaims{}, func(token *jwt.Token) (interface{}, error) {
        if _, ok := token.Method.(*jwt.SigningMethodRSA); !ok {
            return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
        }
        return &ip.signingKey.PublicKey, nil
    })

    if err != nil {
        return nil, fmt.Errorf("token parsing failed: %w", err)
    }

    claims, ok := token.Claims.(*JWTClaims)
    if !ok || !token.Valid {
        return nil, fmt.Errorf("invalid token claims")
    }

    return &Identity{
        ID:          claims.Subject,
        Type:        claims.IdentityType,
        Permissions: claims.Permissions,
        Attributes:  claims.Attributes,
        ValidFrom:   claims.IssuedAt.Time,
        ValidUntil:  claims.ExpiresAt.Time,
    }, nil
}

// RevokeCertificate revokes a certificate
func (ip *IdentityProvider) RevokeCertificate(serialNumber string) error {
    ip.mu.Lock()
    defer ip.mu.Unlock()
    ip.revokedCerts[serialNumber] = time.Now()
    return nil
}

// GetRootCACertificate returns the root CA certificate
func (ip *IdentityProvider) GetRootCACertificate() *x509.Certificate {
    return ip.rootCA
}

// CreateMTLSConfig creates TLS configuration for mTLS
func (ip *IdentityProvider) CreateMTLSConfig(cert *tls.Certificate, isServer bool) *tls.Config {
    rootPool := x509.NewCertPool()
    rootPool.AddCert(ip.rootCA)

    config := &tls.Config{
        Certificates: []tls.Certificate{*cert},
        RootCAs:      rootPool,
        ClientCAs:    rootPool,
        MinVersion:   tls.VersionTLS13,
    }

    if isServer {
        config.ClientAuth = tls.RequireAndVerifyClientCert
    }

    return config
}

func generateRandomID() string {
    b := make([]byte, 16)
    rand.Read(b)
    return base64.URLEncoding.EncodeToString(b)
}

// Import for url package
import "net/url"
```

### The Authorization Service

The authorization service implements RBAC and ABAC policies with support for external policy engines like OPA.

```go
package security

import (
    "context"
    "encoding/json"
    "fmt"
    "regexp"
    "sync"
    "time"
)

// AuthorizationService handles access control decisions
type AuthorizationService struct {
    policies     map[string]*Policy
    roles        map[string]*Role
    roleBindings map[string][]*RoleBinding
    policyEngine PolicyEngine
    cache        AuthzCache
    mu           sync.RWMutex
}

// Policy defines access control rules
type Policy struct {
    ID          string
    Name        string
    Description string
    Effect      PolicyEffect
    Subjects    []Subject
    Resources   []Resource
    Actions     []string
    Conditions  []Condition
    Priority    int
    Enabled     bool
}

type PolicyEffect string

const (
    EffectAllow PolicyEffect = "allow"
    EffectDeny  PolicyEffect = "deny"
)

// Subject defines who the policy applies to
type Subject struct {
    Type   SubjectType
    ID     string
    Regex  string
}

type SubjectType string

const (
    SubjectUser    SubjectType = "user"
    SubjectService SubjectType = "service"
    SubjectRole    SubjectType = "role"
    SubjectGroup   SubjectType = "group"
)

// Resource defines what the policy protects
type Resource struct {
    Type  string  // e.g., "orders", "users", "payments"
    ID    string  // specific ID or "*" for all
    Regex string  // pattern matching
}

// Condition defines contextual requirements
type Condition struct {
    Type      ConditionType
    Key       string
    Operator  string
    Value     interface{}
}

type ConditionType string

const (
    ConditionTimeOfDay    ConditionType = "time_of_day"
    ConditionIPAddress    ConditionType = "ip_address"
    ConditionAttribute    ConditionType = "attribute"
    ConditionRateLimit    ConditionType = "rate_limit"
    ConditionResourceOwner ConditionType = "resource_owner"
)

// Role defines a named set of permissions
type Role struct {
    ID          string
    Name        string
    Permissions []Permission
    Inherits    []string  // Parent roles
}

// Permission defines what actions are allowed on what resources
type Permission struct {
    Resource string
    Actions  []string
}

// RoleBinding binds a role to an identity
type RoleBinding struct {
    ID        string
    RoleID    string
    Subject   Subject
    Namespace string
    CreatedAt time.Time
}

// AuthorizationRequest contains all information for an authz decision
type AuthorizationRequest struct {
    Subject     *Identity
    Action      string
    Resource    Resource
    Context     AuthzContext
}

// AuthzContext provides contextual information for decisions
type AuthzContext struct {
    IPAddress    string
    Timestamp    time.Time
    RequestID    string
    Headers      map[string]string
    ResourceData map[string]interface{}
}

// AuthorizationDecision is the result of an authz check
type AuthorizationDecision struct {
    Allowed     bool
    Reason      string
    PolicyID    string
    CacheHit    bool
    Timestamp   time.Time
}

// PolicyEngine evaluates policies (e.g., OPA)
type PolicyEngine interface {
    Evaluate(ctx context.Context, input map[string]interface{}) (*EvaluationResult, error)
}

type EvaluationResult struct {
    Allow  bool
    Reason string
    Data   map[string]interface{}
}

// AuthzCache caches authorization decisions
type AuthzCache interface {
    Get(key string) (*AuthorizationDecision, bool)
    Set(key string, decision *AuthorizationDecision, ttl time.Duration)
    Invalidate(pattern string)
}

func NewAuthorizationService() *AuthorizationService {
    return &AuthorizationService{
        policies:     make(map[string]*Policy),
        roles:        make(map[string]*Role),
        roleBindings: make(map[string][]*RoleBinding),
    }
}

// Authorize checks if an identity can perform an action on a resource
func (as *AuthorizationService) Authorize(ctx context.Context, req AuthorizationRequest) (*AuthorizationDecision, error) {
    // Check cache first
    cacheKey := as.buildCacheKey(req)
    if as.cache != nil {
        if cached, ok := as.cache.Get(cacheKey); ok {
            cached.CacheHit = true
            return cached, nil
        }
    }

    decision := &AuthorizationDecision{
        Timestamp: time.Now(),
    }

    // Evaluate deny policies first (deny takes precedence)
    denyDecision := as.evaluatePolicies(ctx, req, EffectDeny)
    if denyDecision.Allowed == false && denyDecision.PolicyID != "" {
        // Explicit deny
        decision.Allowed = false
        decision.Reason = denyDecision.Reason
        decision.PolicyID = denyDecision.PolicyID
        return decision, nil
    }

    // Evaluate allow policies
    allowDecision := as.evaluatePolicies(ctx, req, EffectAllow)
    if allowDecision.Allowed {
        decision.Allowed = true
        decision.Reason = allowDecision.Reason
        decision.PolicyID = allowDecision.PolicyID
    } else {
        // Check RBAC
        rbacAllowed := as.checkRBAC(ctx, req)
        if rbacAllowed {
            decision.Allowed = true
            decision.Reason = "RBAC permission granted"
        } else {
            decision.Allowed = false
            decision.Reason = "No matching allow policy and no RBAC permission"
        }
    }

    // Cache the decision
    if as.cache != nil {
        as.cache.Set(cacheKey, decision, 5*time.Minute)
    }

    return decision, nil
}

func (as *AuthorizationService) evaluatePolicies(ctx context.Context, req AuthorizationRequest, effect PolicyEffect) *AuthorizationDecision {
    as.mu.RLock()
    defer as.mu.RUnlock()

    for _, policy := range as.policies {
        if !policy.Enabled || policy.Effect != effect {
            continue
        }

        if as.matchesPolicy(policy, req) {
            if as.evaluateConditions(policy.Conditions, req) {
                return &AuthorizationDecision{
                    Allowed:  effect == EffectAllow,
                    Reason:   fmt.Sprintf("Policy %s matched", policy.Name),
                    PolicyID: policy.ID,
                }
            }
        }
    }

    return &AuthorizationDecision{}
}

func (as *AuthorizationService) matchesPolicy(policy *Policy, req AuthorizationRequest) bool {
    // Check subjects
    subjectMatch := false
    for _, subject := range policy.Subjects {
        if as.matchesSubject(subject, req.Subject) {
            subjectMatch = true
            break
        }
    }
    if !subjectMatch {
        return false
    }

    // Check resources
    resourceMatch := false
    for _, resource := range policy.Resources {
        if as.matchesResource(resource, req.Resource) {
            resourceMatch = true
            break
        }
    }
    if !resourceMatch {
        return false
    }

    // Check actions
    actionMatch := false
    for _, action := range policy.Actions {
        if action == "*" || action == req.Action {
            actionMatch = true
            break
        }
    }

    return actionMatch
}

func (as *AuthorizationService) matchesSubject(subject Subject, identity *Identity) bool {
    switch subject.Type {
    case SubjectUser:
        if identity.Type != IdentityUser {
            return false
        }
        if subject.ID != "" && subject.ID != identity.ID {
            return false
        }
        if subject.Regex != "" {
            matched, _ := regexp.MatchString(subject.Regex, identity.ID)
            return matched
        }
        return true

    case SubjectService:
        if identity.Type != IdentityService {
            return false
        }
        if subject.ID != "" && subject.ID != identity.ID {
            return false
        }
        return true

    case SubjectRole:
        // Check if identity has the role
        return as.hasRole(identity, subject.ID)

    default:
        return false
    }
}

func (as *AuthorizationService) matchesResource(resource Resource, target Resource) bool {
    if resource.Type != "" && resource.Type != target.Type {
        return false
    }

    if resource.ID == "*" {
        return true
    }

    if resource.ID != "" && resource.ID != target.ID {
        return false
    }

    if resource.Regex != "" {
        matched, _ := regexp.MatchString(resource.Regex, target.ID)
        return matched
    }

    return true
}

func (as *AuthorizationService) evaluateConditions(conditions []Condition, req AuthorizationRequest) bool {
    for _, condition := range conditions {
        if !as.evaluateCondition(condition, req) {
            return false
        }
    }
    return true
}

func (as *AuthorizationService) evaluateCondition(condition Condition, req AuthorizationRequest) bool {
    switch condition.Type {
    case ConditionTimeOfDay:
        return as.evaluateTimeCondition(condition, req.Context.Timestamp)

    case ConditionIPAddress:
        return as.evaluateIPCondition(condition, req.Context.IPAddress)

    case ConditionAttribute:
        return as.evaluateAttributeCondition(condition, req.Subject.Attributes)

    case ConditionResourceOwner:
        // Check if subject owns the resource
        ownerID, ok := req.Context.ResourceData["owner_id"].(string)
        if !ok {
            return false
        }
        return ownerID == req.Subject.ID

    default:
        return true
    }
}

func (as *AuthorizationService) evaluateTimeCondition(condition Condition, timestamp time.Time) bool {
    // Example: {"start": "09:00", "end": "17:00"}
    timeRange, ok := condition.Value.(map[string]interface{})
    if !ok {
        return true
    }

    startStr, _ := timeRange["start"].(string)
    endStr, _ := timeRange["end"].(string)

    currentMinutes := timestamp.Hour()*60 + timestamp.Minute()

    startParts := strings.Split(startStr, ":")
    endParts := strings.Split(endStr, ":")

    startHour, _ := strconv.Atoi(startParts[0])
    startMin, _ := strconv.Atoi(startParts[1])
    endHour, _ := strconv.Atoi(endParts[0])
    endMin, _ := strconv.Atoi(endParts[1])

    startMinutes := startHour*60 + startMin
    endMinutes := endHour*60 + endMin

    return currentMinutes >= startMinutes && currentMinutes <= endMinutes
}

func (as *AuthorizationService) evaluateIPCondition(condition Condition, ipAddress string) bool {
    allowed, ok := condition.Value.([]interface{})
    if !ok {
        return true
    }

    for _, ip := range allowed {
        if ipStr, ok := ip.(string); ok {
            if ipStr == ipAddress {
                return true
            }
            // Could also support CIDR matching here
        }
    }

    return false
}

func (as *AuthorizationService) evaluateAttributeCondition(condition Condition, attributes map[string]string) bool {
    value, exists := attributes[condition.Key]
    if !exists {
        return false
    }

    switch condition.Operator {
    case "eq":
        return value == condition.Value.(string)
    case "ne":
        return value != condition.Value.(string)
    case "in":
        values, _ := condition.Value.([]interface{})
        for _, v := range values {
            if value == v.(string) {
                return true
            }
        }
        return false
    default:
        return false
    }
}

func (as *AuthorizationService) checkRBAC(ctx context.Context, req AuthorizationRequest) bool {
    as.mu.RLock()
    defer as.mu.RUnlock()

    // Get roles for the identity
    roles := as.getRolesForIdentity(req.Subject)

    // Check if any role grants the required permission
    for _, roleID := range roles {
        role, ok := as.roles[roleID]
        if !ok {
            continue
        }

        if as.roleHasPermission(role, req.Action, req.Resource, make(map[string]bool)) {
            return true
        }
    }

    return false
}

func (as *AuthorizationService) getRolesForIdentity(identity *Identity) []string {
    var roles []string

    bindings := as.roleBindings[identity.ID]
    for _, binding := range bindings {
        roles = append(roles, binding.RoleID)
    }

    return roles
}

func (as *AuthorizationService) roleHasPermission(role *Role, action string, resource Resource, visited map[string]bool) bool {
    // Prevent infinite loops from circular inheritance
    if visited[role.ID] {
        return false
    }
    visited[role.ID] = true

    // Check direct permissions
    for _, perm := range role.Permissions {
        if as.permissionMatches(perm, action, resource) {
            return true
        }
    }

    // Check inherited roles
    for _, parentID := range role.Inherits {
        if parent, ok := as.roles[parentID]; ok {
            if as.roleHasPermission(parent, action, resource, visited) {
                return true
            }
        }
    }

    return false
}

func (as *AuthorizationService) permissionMatches(perm Permission, action string, resource Resource) bool {
    // Check resource type
    if perm.Resource != "*" && perm.Resource != resource.Type {
        return false
    }

    // Check action
    for _, allowedAction := range perm.Actions {
        if allowedAction == "*" || allowedAction == action {
            return true
        }
    }

    return false
}

func (as *AuthorizationService) hasRole(identity *Identity, roleID string) bool {
    as.mu.RLock()
    defer as.mu.RUnlock()

    bindings := as.roleBindings[identity.ID]
    for _, binding := range bindings {
        if binding.RoleID == roleID {
            return true
        }
    }
    return false
}

func (as *AuthorizationService) buildCacheKey(req AuthorizationRequest) string {
    return fmt.Sprintf("%s:%s:%s:%s", req.Subject.ID, req.Action, req.Resource.Type, req.Resource.ID)
}

// Import for string conversion
import "strconv"
import "strings"
```

### The Secrets Manager

The secrets manager provides secure storage, dynamic secrets generation, and automatic rotation.

```go
package security

import (
    "context"
    "crypto/aes"
    "crypto/cipher"
    "crypto/rand"
    "encoding/base64"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// SecretsManager handles secure storage and retrieval of secrets
type SecretsManager struct {
    storage         SecretStorage
    encryptionKey   []byte
    gcm             cipher.AEAD
    leases          map[string]*SecretLease
    generators      map[string]SecretGenerator
    rotationPolicies map[string]*RotationPolicy
    mu              sync.RWMutex

    // Audit
    auditLog        AuditLogger
}

// Secret represents a stored secret
type Secret struct {
    ID          string
    Path        string
    Version     int
    Data        map[string]string
    Metadata    SecretMetadata
    CreatedAt   time.Time
    UpdatedAt   time.Time
}

// SecretMetadata contains non-sensitive information about a secret
type SecretMetadata struct {
    CreatedBy   string
    Description string
    Tags        []string
    MaxVersions int
    RotationPolicy string
}

// SecretLease tracks temporary access to a secret
type SecretLease struct {
    ID          string
    SecretPath  string
    GrantedTo   string
    ExpiresAt   time.Time
    Renewable   bool
    RenewCount  int
    MaxRenews   int
}

// RotationPolicy defines how secrets are rotated
type RotationPolicy struct {
    ID              string
    Interval        time.Duration
    LastRotation    time.Time
    NextRotation    time.Time
    Generator       string
    NotifyBefore    time.Duration
}

// SecretStorage provides persistence for secrets
type SecretStorage interface {
    Store(ctx context.Context, path string, data []byte) error
    Retrieve(ctx context.Context, path string) ([]byte, error)
    Delete(ctx context.Context, path string) error
    List(ctx context.Context, prefix string) ([]string, error)
}

// SecretGenerator creates dynamic secrets
type SecretGenerator interface {
    Generate(ctx context.Context, config map[string]interface{}) (*DynamicSecret, error)
    Revoke(ctx context.Context, leaseID string) error
}

// DynamicSecret is a generated secret with a lease
type DynamicSecret struct {
    Data        map[string]string
    LeaseID     string
    LeaseDuration time.Duration
    Renewable   bool
}

// AuditLogger logs secret access
type AuditLogger interface {
    LogSecretAccess(ctx context.Context, event SecretAccessEvent) error
}

// SecretAccessEvent records access to a secret
type SecretAccessEvent struct {
    Timestamp   time.Time
    Actor       string
    Action      string
    Path        string
    Success     bool
    IPAddress   string
    Details     map[string]interface{}
}

func NewSecretsManager(storage SecretStorage, auditLog AuditLogger) (*SecretsManager, error) {
    // Generate encryption key
    key := make([]byte, 32)
    if _, err := rand.Read(key); err != nil {
        return nil, fmt.Errorf("failed to generate encryption key: %w", err)
    }

    block, err := aes.NewCipher(key)
    if err != nil {
        return nil, fmt.Errorf("failed to create cipher: %w", err)
    }

    gcm, err := cipher.NewGCM(block)
    if err != nil {
        return nil, fmt.Errorf("failed to create GCM: %w", err)
    }

    sm := &SecretsManager{
        storage:          storage,
        encryptionKey:    key,
        gcm:              gcm,
        leases:           make(map[string]*SecretLease),
        generators:       make(map[string]SecretGenerator),
        rotationPolicies: make(map[string]*RotationPolicy),
        auditLog:         auditLog,
    }

    // Start rotation checker
    go sm.runRotationChecker()

    return sm, nil
}

// Store stores a secret at the given path
func (sm *SecretsManager) Store(ctx context.Context, path string, data map[string]string, metadata SecretMetadata) error {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    // Retrieve existing secret to get version
    var version int
    existing, err := sm.retrieveInternal(ctx, path)
    if err == nil {
        version = existing.Version + 1
    } else {
        version = 1
    }

    secret := &Secret{
        ID:        generateRandomID(),
        Path:      path,
        Version:   version,
        Data:      data,
        Metadata:  metadata,
        CreatedAt: time.Now(),
        UpdatedAt: time.Now(),
    }

    // Serialize and encrypt
    plaintext, err := json.Marshal(secret)
    if err != nil {
        return fmt.Errorf("failed to serialize secret: %w", err)
    }

    encrypted, err := sm.encrypt(plaintext)
    if err != nil {
        return fmt.Errorf("failed to encrypt secret: %w", err)
    }

    // Store
    if err := sm.storage.Store(ctx, path, encrypted); err != nil {
        return fmt.Errorf("failed to store secret: %w", err)
    }

    // Audit log
    sm.auditLog.LogSecretAccess(ctx, SecretAccessEvent{
        Timestamp: time.Now(),
        Actor:     metadata.CreatedBy,
        Action:    "store",
        Path:      path,
        Success:   true,
    })

    return nil
}

// Retrieve retrieves a secret by path
func (sm *SecretsManager) Retrieve(ctx context.Context, path string, requestor string) (*Secret, error) {
    sm.mu.RLock()
    defer sm.mu.RUnlock()

    secret, err := sm.retrieveInternal(ctx, path)

    // Audit regardless of success
    sm.auditLog.LogSecretAccess(ctx, SecretAccessEvent{
        Timestamp: time.Now(),
        Actor:     requestor,
        Action:    "retrieve",
        Path:      path,
        Success:   err == nil,
    })

    return secret, err
}

func (sm *SecretsManager) retrieveInternal(ctx context.Context, path string) (*Secret, error) {
    encrypted, err := sm.storage.Retrieve(ctx, path)
    if err != nil {
        return nil, fmt.Errorf("secret not found: %w", err)
    }

    plaintext, err := sm.decrypt(encrypted)
    if err != nil {
        return nil, fmt.Errorf("failed to decrypt secret: %w", err)
    }

    var secret Secret
    if err := json.Unmarshal(plaintext, &secret); err != nil {
        return nil, fmt.Errorf("failed to deserialize secret: %w", err)
    }

    return &secret, nil
}

// GenerateDynamicSecret generates a dynamic secret with a lease
func (sm *SecretsManager) GenerateDynamicSecret(ctx context.Context, generatorName string, config map[string]interface{}, requestor string) (*DynamicSecret, error) {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    generator, ok := sm.generators[generatorName]
    if !ok {
        return nil, fmt.Errorf("generator %s not found", generatorName)
    }

    dynamicSecret, err := generator.Generate(ctx, config)
    if err != nil {
        return nil, fmt.Errorf("failed to generate secret: %w", err)
    }

    // Create lease
    lease := &SecretLease{
        ID:         dynamicSecret.LeaseID,
        SecretPath: generatorName,
        GrantedTo:  requestor,
        ExpiresAt:  time.Now().Add(dynamicSecret.LeaseDuration),
        Renewable:  dynamicSecret.Renewable,
        MaxRenews:  5,
    }

    sm.leases[lease.ID] = lease

    // Audit
    sm.auditLog.LogSecretAccess(ctx, SecretAccessEvent{
        Timestamp: time.Now(),
        Actor:     requestor,
        Action:    "generate_dynamic",
        Path:      generatorName,
        Success:   true,
        Details:   map[string]interface{}{"lease_id": lease.ID},
    })

    return dynamicSecret, nil
}

// RenewLease renews a secret lease
func (sm *SecretsManager) RenewLease(ctx context.Context, leaseID string, requestor string) (*SecretLease, error) {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    lease, ok := sm.leases[leaseID]
    if !ok {
        return nil, fmt.Errorf("lease not found")
    }

    if lease.GrantedTo != requestor {
        return nil, fmt.Errorf("not authorized to renew this lease")
    }

    if !lease.Renewable {
        return nil, fmt.Errorf("lease is not renewable")
    }

    if lease.RenewCount >= lease.MaxRenews {
        return nil, fmt.Errorf("max renewals exceeded")
    }

    // Extend by original duration
    originalDuration := lease.ExpiresAt.Sub(time.Now())
    if originalDuration < time.Hour {
        originalDuration = time.Hour
    }

    lease.ExpiresAt = time.Now().Add(originalDuration)
    lease.RenewCount++

    return lease, nil
}

// RevokeLease revokes a secret lease
func (sm *SecretsManager) RevokeLease(ctx context.Context, leaseID string) error {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    lease, ok := sm.leases[leaseID]
    if !ok {
        return nil
    }

    // Revoke through generator
    generator, ok := sm.generators[lease.SecretPath]
    if ok {
        if err := generator.Revoke(ctx, leaseID); err != nil {
            return fmt.Errorf("failed to revoke: %w", err)
        }
    }

    delete(sm.leases, leaseID)

    return nil
}

// SetRotationPolicy sets a rotation policy for a secret
func (sm *SecretsManager) SetRotationPolicy(path string, policy *RotationPolicy) {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    policy.NextRotation = time.Now().Add(policy.Interval)
    sm.rotationPolicies[path] = policy
}

func (sm *SecretsManager) runRotationChecker() {
    ticker := time.NewTicker(time.Minute)
    defer ticker.Stop()

    for range ticker.C {
        sm.checkRotations()
    }
}

func (sm *SecretsManager) checkRotations() {
    sm.mu.Lock()
    defer sm.mu.Unlock()

    now := time.Now()

    for path, policy := range sm.rotationPolicies {
        if now.After(policy.NextRotation) {
            // Rotate the secret
            go sm.rotateSecret(context.Background(), path, policy)
        }
    }
}

func (sm *SecretsManager) rotateSecret(ctx context.Context, path string, policy *RotationPolicy) {
    generator, ok := sm.generators[policy.Generator]
    if !ok {
        return
    }

    // Generate new secret
    newSecret, err := generator.Generate(ctx, nil)
    if err != nil {
        return
    }

    // Store new version
    _ = sm.Store(ctx, path, newSecret.Data, SecretMetadata{
        CreatedBy:   "rotation",
        Description: fmt.Sprintf("Rotated at %s", time.Now()),
    })

    // Update policy
    sm.mu.Lock()
    policy.LastRotation = time.Now()
    policy.NextRotation = time.Now().Add(policy.Interval)
    sm.mu.Unlock()
}

func (sm *SecretsManager) encrypt(plaintext []byte) ([]byte, error) {
    nonce := make([]byte, sm.gcm.NonceSize())
    if _, err := rand.Read(nonce); err != nil {
        return nil, err
    }

    ciphertext := sm.gcm.Seal(nonce, nonce, plaintext, nil)
    return ciphertext, nil
}

func (sm *SecretsManager) decrypt(ciphertext []byte) ([]byte, error) {
    nonceSize := sm.gcm.NonceSize()
    if len(ciphertext) < nonceSize {
        return nil, fmt.Errorf("ciphertext too short")
    }

    nonce, ciphertext := ciphertext[:nonceSize], ciphertext[nonceSize:]
    return sm.gcm.Open(nil, nonce, ciphertext, nil)
}

// RegisterGenerator registers a dynamic secret generator
func (sm *SecretsManager) RegisterGenerator(name string, generator SecretGenerator) {
    sm.mu.Lock()
    defer sm.mu.Unlock()
    sm.generators[name] = generator
}

// DatabaseCredentialGenerator generates database credentials
type DatabaseCredentialGenerator struct {
    db             DatabaseAdmin
    roleTemplate   string
    expirationTime time.Duration
}

// DatabaseAdmin interface for database administration
type DatabaseAdmin interface {
    CreateUser(ctx context.Context, username, password string) error
    GrantRole(ctx context.Context, username, role string) error
    DropUser(ctx context.Context, username string) error
}

func (g *DatabaseCredentialGenerator) Generate(ctx context.Context, config map[string]interface{}) (*DynamicSecret, error) {
    // Generate random credentials
    username := fmt.Sprintf("svc_%s", generateRandomID()[:8])
    password := generateSecurePassword(32)

    // Create user in database
    if err := g.db.CreateUser(ctx, username, password); err != nil {
        return nil, err
    }

    // Grant role
    if err := g.db.GrantRole(ctx, username, g.roleTemplate); err != nil {
        // Clean up
        g.db.DropUser(ctx, username)
        return nil, err
    }

    return &DynamicSecret{
        Data: map[string]string{
            "username": username,
            "password": password,
        },
        LeaseID:       generateRandomID(),
        LeaseDuration: g.expirationTime,
        Renewable:     true,
    }, nil
}

func (g *DatabaseCredentialGenerator) Revoke(ctx context.Context, leaseID string) error {
    // Would look up username from lease and drop user
    return nil
}

func generateSecurePassword(length int) string {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*"
    b := make([]byte, length)
    for i := range b {
        n, _ := rand.Int(rand.Reader, big.NewInt(int64(len(charset))))
        b[i] = charset[n.Int64()]
    }
    return string(b)
}

// Import for big.Int
import "math/big"
```

### The Audit Logger

The audit logger provides tamper-resistant logging of security events.

```go
package security

import (
    "context"
    "crypto/hmac"
    "crypto/sha256"
    "encoding/hex"
    "encoding/json"
    "fmt"
    "sync"
    "time"
)

// AuditLogEntry represents a single audit log entry
type AuditLogEntry struct {
    ID            string
    Timestamp     time.Time
    EventType     AuditEventType
    Actor         AuditActor
    Target        AuditTarget
    Action        string
    Result        AuditResult
    Details       map[string]interface{}
    PreviousHash  string
    Hash          string
    Signature     string
}

type AuditEventType string

const (
    EventAuthentication AuditEventType = "authentication"
    EventAuthorization  AuditEventType = "authorization"
    EventDataAccess     AuditEventType = "data_access"
    EventConfigChange   AuditEventType = "config_change"
    EventSecretAccess   AuditEventType = "secret_access"
    EventAdminAction    AuditEventType = "admin_action"
)

// AuditActor identifies who performed the action
type AuditActor struct {
    ID          string
    Type        string
    IPAddress   string
    UserAgent   string
    SessionID   string
}

// AuditTarget identifies what was acted upon
type AuditTarget struct {
    Type        string
    ID          string
    Name        string
}

type AuditResult string

const (
    ResultSuccess AuditResult = "success"
    ResultFailure AuditResult = "failure"
    ResultDenied  AuditResult = "denied"
)

// SecureAuditLogger provides tamper-resistant audit logging
type SecureAuditLogger struct {
    storage       AuditStorage
    signingKey    []byte
    lastHash      string
    mu            sync.Mutex

    // Configuration
    bufferSize    int
    flushInterval time.Duration
    buffer        []*AuditLogEntry

    // Alerts
    alertRules    []AlertRule
    alertHandler  AlertHandler
}

// AuditStorage persists audit logs
type AuditStorage interface {
    Append(ctx context.Context, entry *AuditLogEntry) error
    Query(ctx context.Context, query AuditQuery) ([]*AuditLogEntry, error)
    GetLatestHash(ctx context.Context) (string, error)
}

// AuditQuery defines criteria for querying audit logs
type AuditQuery struct {
    StartTime   time.Time
    EndTime     time.Time
    EventTypes  []AuditEventType
    ActorID     string
    TargetID    string
    Results     []AuditResult
    Limit       int
    Offset      int
}

// AlertRule triggers alerts based on audit events
type AlertRule struct {
    Name        string
    Condition   func(*AuditLogEntry) bool
    Severity    string
}

// AlertHandler handles security alerts
type AlertHandler interface {
    SendAlert(ctx context.Context, alert SecurityAlert) error
}

// SecurityAlert represents a security alert
type SecurityAlert struct {
    ID          string
    Timestamp   time.Time
    Severity    string
    Title       string
    Description string
    Event       *AuditLogEntry
}

func NewSecureAuditLogger(storage AuditStorage, signingKey []byte) (*SecureAuditLogger, error) {
    // Get last hash from storage for chain continuity
    lastHash, err := storage.GetLatestHash(context.Background())
    if err != nil {
        lastHash = "genesis"
    }

    logger := &SecureAuditLogger{
        storage:       storage,
        signingKey:    signingKey,
        lastHash:      lastHash,
        bufferSize:    100,
        flushInterval: 5 * time.Second,
        buffer:        make([]*AuditLogEntry, 0, 100),
        alertRules:    make([]AlertRule, 0),
    }

    // Start background flusher
    go logger.runFlusher()

    // Add default alert rules
    logger.addDefaultAlertRules()

    return logger, nil
}

// Log records an audit event
func (l *SecureAuditLogger) Log(ctx context.Context, entry *AuditLogEntry) error {
    l.mu.Lock()
    defer l.mu.Unlock()

    // Set timestamp and ID
    entry.Timestamp = time.Now()
    entry.ID = generateRandomID()

    // Calculate hash (chained to previous)
    entry.PreviousHash = l.lastHash
    entry.Hash = l.calculateHash(entry)
    entry.Signature = l.sign(entry.Hash)

    // Update chain
    l.lastHash = entry.Hash

    // Add to buffer
    l.buffer = append(l.buffer, entry)

    // Flush if buffer is full
    if len(l.buffer) >= l.bufferSize {
        l.flush(ctx)
    }

    // Check alert rules
    go l.checkAlerts(ctx, entry)

    return nil
}

// LogAuthentication logs an authentication event
func (l *SecureAuditLogger) LogAuthentication(ctx context.Context, actor AuditActor, success bool, details map[string]interface{}) error {
    result := ResultSuccess
    if !success {
        result = ResultFailure
    }

    return l.Log(ctx, &AuditLogEntry{
        EventType: EventAuthentication,
        Actor:     actor,
        Action:    "authenticate",
        Result:    result,
        Details:   details,
    })
}

// LogAuthorization logs an authorization decision
func (l *SecureAuditLogger) LogAuthorization(ctx context.Context, actor AuditActor, target AuditTarget, action string, allowed bool, reason string) error {
    result := ResultSuccess
    if !allowed {
        result = ResultDenied
    }

    return l.Log(ctx, &AuditLogEntry{
        EventType: EventAuthorization,
        Actor:     actor,
        Target:    target,
        Action:    action,
        Result:    result,
        Details:   map[string]interface{}{"reason": reason},
    })
}

// LogDataAccess logs data access
func (l *SecureAuditLogger) LogDataAccess(ctx context.Context, actor AuditActor, target AuditTarget, action string, details map[string]interface{}) error {
    return l.Log(ctx, &AuditLogEntry{
        EventType: EventDataAccess,
        Actor:     actor,
        Target:    target,
        Action:    action,
        Result:    ResultSuccess,
        Details:   details,
    })
}

// LogSecretAccess implements AuditLogger interface
func (l *SecureAuditLogger) LogSecretAccess(ctx context.Context, event SecretAccessEvent) error {
    result := ResultSuccess
    if !event.Success {
        result = ResultFailure
    }

    return l.Log(ctx, &AuditLogEntry{
        EventType: EventSecretAccess,
        Actor: AuditActor{
            ID:        event.Actor,
            IPAddress: event.IPAddress,
        },
        Target: AuditTarget{
            Type: "secret",
            ID:   event.Path,
        },
        Action:  event.Action,
        Result:  result,
        Details: event.Details,
    })
}

func (l *SecureAuditLogger) calculateHash(entry *AuditLogEntry) string {
    data := fmt.Sprintf("%s:%s:%s:%s:%s:%s:%s",
        entry.ID,
        entry.Timestamp.Format(time.RFC3339Nano),
        entry.EventType,
        entry.Actor.ID,
        entry.Action,
        entry.Result,
        entry.PreviousHash,
    )

    hash := sha256.Sum256([]byte(data))
    return hex.EncodeToString(hash[:])
}

func (l *SecureAuditLogger) sign(hash string) string {
    h := hmac.New(sha256.New, l.signingKey)
    h.Write([]byte(hash))
    return hex.EncodeToString(h.Sum(nil))
}

// VerifyIntegrity verifies the integrity of the audit log chain
func (l *SecureAuditLogger) VerifyIntegrity(ctx context.Context, entries []*AuditLogEntry) error {
    var previousHash string

    for i, entry := range entries {
        // Verify signature
        expectedSig := l.sign(entry.Hash)
        if entry.Signature != expectedSig {
            return fmt.Errorf("invalid signature at entry %d", i)
        }

        // Verify hash chain
        if i > 0 && entry.PreviousHash != previousHash {
            return fmt.Errorf("broken hash chain at entry %d", i)
        }

        // Verify hash calculation
        expectedHash := l.calculateHash(entry)
        if entry.Hash != expectedHash {
            return fmt.Errorf("invalid hash at entry %d", i)
        }

        previousHash = entry.Hash
    }

    return nil
}

func (l *SecureAuditLogger) runFlusher() {
    ticker := time.NewTicker(l.flushInterval)
    defer ticker.Stop()

    for range ticker.C {
        l.mu.Lock()
        if len(l.buffer) > 0 {
            l.flush(context.Background())
        }
        l.mu.Unlock()
    }
}

func (l *SecureAuditLogger) flush(ctx context.Context) {
    for _, entry := range l.buffer {
        if err := l.storage.Append(ctx, entry); err != nil {
            // Log error, but continue
            fmt.Printf("Failed to persist audit entry: %v\n", err)
        }
    }
    l.buffer = l.buffer[:0]
}

func (l *SecureAuditLogger) checkAlerts(ctx context.Context, entry *AuditLogEntry) {
    for _, rule := range l.alertRules {
        if rule.Condition(entry) {
            alert := SecurityAlert{
                ID:          generateRandomID(),
                Timestamp:   time.Now(),
                Severity:    rule.Severity,
                Title:       rule.Name,
                Description: fmt.Sprintf("Alert triggered for event %s", entry.ID),
                Event:       entry,
            }

            if l.alertHandler != nil {
                l.alertHandler.SendAlert(ctx, alert)
            }
        }
    }
}

func (l *SecureAuditLogger) addDefaultAlertRules() {
    // Alert on authentication failures
    l.alertRules = append(l.alertRules, AlertRule{
        Name:     "Authentication Failure",
        Severity: "medium",
        Condition: func(entry *AuditLogEntry) bool {
            return entry.EventType == EventAuthentication && entry.Result == ResultFailure
        },
    })

    // Alert on authorization denials
    l.alertRules = append(l.alertRules, AlertRule{
        Name:     "Authorization Denied",
        Severity: "low",
        Condition: func(entry *AuditLogEntry) bool {
            return entry.EventType == EventAuthorization && entry.Result == ResultDenied
        },
    })

    // Alert on admin actions
    l.alertRules = append(l.alertRules, AlertRule{
        Name:     "Admin Action",
        Severity: "high",
        Condition: func(entry *AuditLogEntry) bool {
            return entry.EventType == EventAdminAction
        },
    })
}

// AddAlertRule adds a custom alert rule
func (l *SecureAuditLogger) AddAlertRule(rule AlertRule) {
    l.mu.Lock()
    defer l.mu.Unlock()
    l.alertRules = append(l.alertRules, rule)
}

// Query queries the audit log
func (l *SecureAuditLogger) Query(ctx context.Context, query AuditQuery) ([]*AuditLogEntry, error) {
    return l.storage.Query(ctx, query)
}

// Export exports audit logs for compliance reporting
func (l *SecureAuditLogger) Export(ctx context.Context, query AuditQuery) ([]byte, error) {
    entries, err := l.storage.Query(ctx, query)
    if err != nil {
        return nil, err
    }

    // Verify integrity before export
    if err := l.VerifyIntegrity(ctx, entries); err != nil {
        return nil, fmt.Errorf("integrity verification failed: %w", err)
    }

    return json.Marshal(entries)
}
```

---

## 🏗️ Architecture

### Zero Trust Security Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        ZERO TRUST SECURITY ARCHITECTURE                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌─────────────────────────────────────────────────────────────────┐     │
│    │                     IDENTITY LAYER                              │     │
│    │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │     │
│    │  │  Identity   │  │ Certificate │  │    SPIFFE   │             │     │
│    │  │  Provider   │  │  Authority  │  │    SPIRE    │             │     │
│    │  │             │  │             │  │             │             │     │
│    │  │  - JWT      │  │  - mTLS     │  │  - Service  │             │     │
│    │  │  - OAuth    │  │  - Rotation │  │    Identity │             │     │
│    │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │     │
│    │         └─────────────────┴─────────────────┘                   │     │
│    │                           │                                     │     │
│    └───────────────────────────┼─────────────────────────────────────┘     │
│                                ▼                                           │
│    ┌─────────────────────────────────────────────────────────────────┐     │
│    │                   AUTHORIZATION LAYER                           │     │
│    │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │     │
│    │  │    RBAC     │  │    ABAC     │  │    OPA      │             │     │
│    │  │   Engine    │  │   Engine    │  │   Policy    │             │     │
│    │  │             │  │             │  │             │             │     │
│    │  │  Roles,     │  │  Context,   │  │  Rego       │             │     │
│    │  │  Bindings   │  │  Conditions │  │  Policies   │             │     │
│    │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │     │
│    │         └─────────────────┴─────────────────┘                   │     │
│    │                           │                                     │     │
│    └───────────────────────────┼─────────────────────────────────────┘     │
│                                ▼                                           │
│    ┌─────────────────────────────────────────────────────────────────┐     │
│    │                    DATA PROTECTION LAYER                        │     │
│    │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │     │
│    │  │   Secrets   │  │ Encryption  │  │   Audit     │             │     │
│    │  │   Manager   │  │   Service   │  │   Logger    │             │     │
│    │  │             │  │             │  │             │             │     │
│    │  │  Vault,     │  │  TLS, E2E,  │  │  Tamper-    │             │     │
│    │  │  Dynamic    │  │  At-rest    │  │  proof      │             │     │
│    │  └─────────────┘  └─────────────┘  └─────────────┘             │     │
│    └─────────────────────────────────────────────────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Service-to-Service Authentication Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                   SERVICE-TO-SERVICE AUTHENTICATION                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    Service A                                Service B                       │
│         │                                        │                          │
│         │  1. Initiate TLS Handshake            │                          │
│         │ ────────────────────────────────────▶ │                          │
│         │                                        │                          │
│         │  2. Present Certificate               │                          │
│         │ ◀──────────────────────────────────── │                          │
│         │                                        │                          │
│         │  3. Verify: spiffe://domain/service-b │                          │
│         │    ├── Valid CA signature?            │                          │
│         │    ├── Not expired?                   │                          │
│         │    └── Not revoked?                   │                          │
│         │                                        │                          │
│         │  4. Present Certificate               │                          │
│         │ ────────────────────────────────────▶ │                          │
│         │                                        │                          │
│         │  5. Verify: spiffe://domain/service-a │                          │
│         │                                        │                          │
│         │  6. mTLS Connection Established       │                          │
│         │ ◀─────────────────────────────────────│                          │
│         │         (Encrypted Channel)            │                          │
│         │                                        │                          │
│         │  7. Request with Identity Context     │                          │
│         │ ────────────────────────────────────▶ │                          │
│         │    Authorization-Context:             │                          │
│         │    {                                  │                          │
│         │      "identity": "service-a",         │                          │
│         │      "namespace": "production",       │                          │
│         │      "permissions": ["read", "write"] │                          │
│         │    }                                   │                          │
│         │                                        │                          │
│         │  8. Authorization Check               │                          │
│         │                        ┌──────────────┤                          │
│         │                        │  Policy      │                          │
│         │                        │  Decision    │                          │
│         │                        │  Point       │                          │
│         │                        └──────────────┤                          │
│         │                                        │                          │
│         │  9. Response (if authorized)          │                          │
│         │ ◀──────────────────────────────────── │                          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Authentication Method Tradeoffs

| Method | Security | Complexity | Performance | Rotation |
|--------|----------|------------|-------------|----------|
| **mTLS** | Very High | High | Medium | Automated |
| **JWT** | High | Medium | Fast | Manual |
| **API Keys** | Medium | Low | Fast | Manual |
| **OAuth 2.0** | High | High | Medium | Per-token |

### Authorization Model Tradeoffs

| Model | Flexibility | Complexity | Performance | Audit |
|-------|-------------|------------|-------------|-------|
| **RBAC** | Medium | Low | Fast | Good |
| **ABAC** | High | High | Medium | Good |
| **ReBAC** | High | High | Complex | Complex |
| **ACL** | Low | Low | Fast | Simple |

---

## 📝 Summary

Security in distributed systems requires defense at every layer:

1. **Identity**: Establish strong service and user identity through mTLS, SPIFFE/SPIRE, and JWTs. Never assume implicit trust.

2. **Authorization**: Implement fine-grained access control with RBAC and ABAC. Enforce at every service, not just the edge.

3. **Secrets Management**: Use dedicated systems like Vault. Generate dynamic secrets with short lifetimes. Rotate regularly.

4. **Encryption**: Encrypt data in transit (mTLS) and at rest. Manage keys carefully through proper key management systems.

5. **Audit Logging**: Log security events with tamper-proof chains. Monitor for anomalies and maintain compliance records.

6. **Zero Trust**: Verify explicitly, use least-privilege access, and assume breach. Network location doesn't imply trust.

The key principles are:
- **Defense in depth**: Multiple layers of security
- **Least privilege**: Grant minimum necessary access
- **Assume breach**: Design to limit damage when compromise occurs
- **Verify everything**: No implicit trust

---

## ❓ Questions to Think About

### 1. How do you implement zero trust in an existing system with legacy components?

Migrating to zero trust is challenging when existing systems assume network-based trust.

**Incremental adoption**:
- **Service mesh overlay**: Deploy Istio/Linkerd to add mTLS without changing applications. Start with permissive mode (observe but don't enforce), then gradually tighten.
- **Sidecar proxies**: Add proxies that handle authentication before traffic reaches legacy services.
- **Identity bridging**: Issue identity tokens to legacy services even if they can't verify them downstream services can verify.

**Phased approach**:
1. **Inventory**: Map all services and communication patterns.
2. **Add observability**: See what's talking to what.
3. **Add authentication**: Start enforcing identity verification.
4. **Add authorization**: Implement access policies.
5. **Remove implicit trust**: Eliminate network-based access.

**Handling exceptions**:
- Some legacy systems truly can't be updated. Document exceptions, add compensating controls (network isolation, enhanced monitoring), and plan for eventual replacement.

### 2. What are the security implications of service mesh versus in-application security?

Both approaches have tradeoffs in security, complexity, and control.

**Service mesh advantages**:
- **Consistent enforcement**: Security policies apply uniformly without trusting each application to implement correctly.
- **Separation of concerns**: Developers don't need to implement security; it's handled at infrastructure level.
- **Visibility**: Centralized telemetry for all service communication.

**In-application security advantages**:
- **Semantic understanding**: Application knows the meaning of data and can apply appropriate protections.
- **Fine-grained control**: Authorization can consider business logic context.
- **No proxy overhead**: Direct communication without sidecar latency.

**Combined approach**:
- **Mesh for transport security**: mTLS, basic network policy.
- **Application for business authorization**: Who can perform which business operations.
- **Defense in depth**: Even if one layer fails, the other provides protection.

### 3. How do you handle secrets in a CI/CD pipeline securely?

CI/CD pipelines need secrets (deploy keys, API tokens) but run in potentially hostile environments.

**Secret injection patterns**:
- **Just-in-time secrets**: Retrieve secrets from Vault/Secrets Manager at deploy time, not stored in pipeline config.
- **Short-lived credentials**: Generate pipeline-specific credentials that expire after the build.
- **OIDC federation**: Exchange pipeline identity for cloud credentials without storing secrets.

**Pipeline security**:
- **Isolated runners**: Run pipeline jobs in ephemeral, isolated environments.
- **Audit trail**: Log all secret access with pipeline context.
- **Least privilege**: Pipeline credentials can only do what's needed (deploy, not admin).

**Common mistakes to avoid**:
- Secrets in environment variables visible to all steps
- Secrets printed in logs
- Secrets in build artifacts
- Long-lived credentials in pipeline configuration

### 4. What's the right balance between security and developer productivity?

Security controls that frustrate developers get bypassed. The goal is security that enables rather than blocks.

**Developer experience principles**:
- **Secure by default**: Default configurations should be secure. Developers shouldn't have to think about security for common cases.
- **Minimal friction for common cases**: 90% of operations should be seamless. Only unusual cases require extra steps.
- **Clear guidance**: When security blocks something, explain why and what to do instead.

**Productivity-preserving security**:
- **Automated secret management**: No manual secret handling tools inject secrets automatically.
- **Self-service authorization**: Teams can grant permissions within their scope without security team involvement.
- **Local development**: Security controls that work locally, not just in production.

**Where to require friction**:
- **High-risk operations**: Production database access, changing security policies.
- **Unusual patterns**: Accessing sensitive data outside normal workflows.
- **Exception requests**: When someone needs to bypass controls, make them explain why.

### 5. How do you detect and respond to a compromised service identity?

When an attacker gains access to a service's credentials, detection and response are critical.

**Detection signals**:
- **Anomalous behavior**: Service making unusual requests, accessing unexpected data.
- **Impossible travel**: Service identity used from multiple locations simultaneously.
- **Pattern deviation**: Requests don't match normal service behavior patterns.
- **External threat intelligence**: Known-bad IPs or patterns.

**Response actions**:
- **Immediate revocation**: Revoke certificates/tokens for the compromised identity.
- **Session termination**: Kill all active connections using that identity.
- **Blast radius containment**: Identify what the compromised identity accessed.
- **Forensics**: Preserve logs and evidence for investigation.

**Prevention for next time**:
- **Shorter credential lifetimes**: Limit window of opportunity.
- **Tighter authorization**: Compromised service can only access what it normally accesses.
- **Better monitoring**: Detect anomalies faster.

### 6. How do you secure data that must flow across trust boundaries?

When data leaves your control going to third parties, crossing organizational boundaries different security models apply.

**Data protection strategies**:
- **Encryption before transit**: Encrypt with keys only the recipient can access.
- **Tokenization**: Replace sensitive data with tokens; only authorized parties can detokenize.
- **Data minimization**: Send only necessary data, not full records.

**Trust establishment**:
- **Contractual controls**: Legal agreements about data handling.
- **Technical verification**: Attestation that recipient meets security requirements.
- **Audit rights**: Ability to verify compliance.

**Cross-boundary patterns**:
- **API gateways**: Controlled egress points that enforce data policies.
- **Data classification**: Automatic detection and handling of sensitive data.
- **Watermarking**: Embed identifiers to track data if it leaks.

### 7. What's the security impact of ephemeral infrastructure (containers, serverless)?

Ephemeral infrastructure creates both security opportunities and challenges.

**Security benefits**:
- **Immutability**: Containers don't change after deployment compromise can't persist.
- **Fresh state**: Each instance starts clean, no accumulated vulnerabilities.
- **Fast rotation**: Easy to redeploy with patched images.

**Security challenges**:
- **Identity is dynamic**: Can't use static credentials tied to specific servers.
- **State management**: Where do secrets and session data live?
- **Visibility**: Ephemeral instances are harder to monitor and debug.

**Best practices**:
- **Workload identity**: Use cloud-native identity (IAM roles, workload identity) rather than static credentials.
- **Image security**: Scan images for vulnerabilities before deployment.
- **Runtime protection**: Monitor container behavior for anomalies.
- **Immutable logs**: Ship logs to durable storage before container dies.

### 8. How do you implement security monitoring without creating privacy violations?

Security monitoring often requires observing user behavior, which can conflict with privacy.

**Privacy-preserving monitoring**:
- **Aggregation**: Monitor aggregate patterns, not individual actions.
- **Anonymization**: Remove or hash identifiable information in security logs.
- **Purpose limitation**: Collect only what's needed for security, not everything.

**Transparency and consent**:
- **Clear policies**: Users know what's monitored and why.
- **Access controls on monitoring data**: Security team can access, but not everyone.
- **Retention limits**: Don't keep monitoring data indefinitely.

**Technical approaches**:
- **Differential privacy**: Add noise to prevent identifying individuals.
- **Secure enclaves**: Process sensitive data in isolated environments.
- **Behavioral analytics**: Detect anomalies without seeing content.

### 9. How do you secure APIs that third parties consume?

External APIs face different threats than internal services and require different protections.

**API security layers**:
- **Authentication**: API keys, OAuth, or mTLS for client identification.
- **Rate limiting**: Prevent abuse and DoS.
- **Input validation**: Rigorous validation of all inputs.
- **Output filtering**: Don't leak internal details in errors.

**Third-party management**:
- **Developer portal**: Controlled onboarding with agreement to terms.
- **Scoped credentials**: Different API keys for different permission levels.
- **Usage monitoring**: Track how each consumer uses the API.
- **Revocation capability**: Ability to instantly disable misbehaving consumers.

**Common vulnerabilities**:
- **Broken object-level authorization**: User A accessing User B's data.
- **Excessive data exposure**: API returns more than needed.
- **Lack of rate limiting**: APIs vulnerable to brute force or scraping.

### 10. How do you maintain security during rapid deployment cycles?

Fast deployment can introduce vulnerabilities if security isn't integrated into the process.

**Shift-left security**:
- **Security in design**: Threat modeling during design, not after implementation.
- **Secure coding training**: Developers know common vulnerabilities.
- **Pre-commit hooks**: Catch secrets in code before commit.

**Automated security testing**:
- **SAST in CI**: Static analysis on every PR.
- **DAST in staging**: Dynamic testing in pre-production.
- **Dependency scanning**: Alert on vulnerable dependencies.
- **Container scanning**: Check images before deployment.

**Deployment safeguards**:
- **Security gate**: Deployments require passing security checks.
- **Canary analysis**: Monitor security metrics during canary.
- **Rollback capability**: Quick revert if security issue detected.

**Cultural elements**:
- **Security champions**: Developers who care about security embedded in teams.
- **Blameless security postmortems**: Learn from security issues without punishment.
- **Security as feature**: Security improvements are valued, not just features.
