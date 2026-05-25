---
title: "Incident Response - Handling Production Emergencies"
description: "Runbooks, monitoring, alerting, escalation, postmortems, rollback strategies, and maintaining reliability under pressure with complete implementations."
topic: "distributed-systems"
category: "system-design"
difficulty: "expert"
tags: ["incident-response", "production", "postmortem", "reliability", "on-call", "monitoring"]
date: "2024-03-11"
author: "DevSwiftTools"
readtime: "55"
---

# Part 39: Incident Response - Handling Production Emergencies

*"An incident is not a failure of your system; it's a moment of truth for your organization. How you respond reveals the real quality of your engineering culture, your processes, and your people."*

---

## 🔥 The Problem

It's 2:47 AM on a Saturday. Our e-commerce platform suddenly shows a 500% increase in error rates. The payment service is failing, orders aren't processing, and customer support is being flooded with complaints. Revenue loss is estimated at $50,000 per minute.

The on-call engineer is paged but has never seen this type of failure before. Multiple teams start investigating simultaneously without coordination. Some attempt fixes that make things worse. Communication breaks down the executive team is asking for updates that no one has time to provide. After 47 minutes of chaos, someone discovers the root cause was a misconfigured database connection pool, but by then we've lost $2.3 million in revenue and significant customer trust.

**The core challenges we face**:

1. **Detection latency**: Problems weren't detected until customers reported them, 8 minutes after the incident began
2. **Unclear ownership**: No one knew who was in charge or what their role should be
3. **Knowledge gaps**: The on-call engineer lacked context about the failing system
4. **Communication breakdown**: Stakeholders were uninformed, causing parallel investigations
5. **Missing runbooks**: No documented procedures for this failure mode
6. **No rollback plan**: Teams hesitated to take action without clear rollback procedures
7. **Post-incident learning**: The same type of incident had occurred before but wasn't properly documented

Incident response isn't about preventing all failures it's about handling them effectively when they inevitably occur.

---

## 💡 Inspiration

The evolution of incident response practices draws from military command-and-control, aviation safety, and nuclear plant operations all domains where failures have severe consequences.

**The NASA approach** to incident management emerged from the Apollo program. After the Apollo 1 fire in 1967, NASA developed rigorous incident response procedures including clear command structures, documented procedures, and mandatory post-incident reviews. These practices saved Apollo 13's crew when disaster struck.

**Aviation's Crew Resource Management (CRM)**, developed after studies of airline accidents in the 1970s, showed that many crashes resulted from poor communication and coordination in the cockpit, not individual incompetence. CRM established clear roles, standardized communication protocols, and non-hierarchical problem-solving during emergencies.

**Toyota's Andon cord** system allowed any worker to stop the production line when they noticed a problem. This created a culture where identifying problems was valued, not punished. The concept of "stopping to fix" rather than "pushing through problems" influenced how tech companies think about incident response.

**Google's Site Reliability Engineering (SRE)** practices, documented in their 2016 SRE book, codified many incident response practices including blameless postmortems, error budgets, and on-call rotations. These practices spread across the industry.

**PagerDuty's 2015 open-sourcing** of their incident response documentation provided templates that many organizations adapted, establishing a common vocabulary for incident management.

Today's incident response combines these influences: clear command structures, defined roles, blameless culture, automated detection, and systematic learning from failures.

---

## 🛠️ The Solution

We'll build a comprehensive incident management system that handles detection, response coordination, communication, and post-incident learning.

### Core Components Overview

| Component | Purpose | Key Feature |
|-----------|---------|-------------|
| **AlertManager** | Detects anomalies and triggers alerts | Multi-channel notification, deduplication |
| **IncidentManager** | Coordinates incident lifecycle | State machine, role assignment |
| **EscalationEngine** | Routes alerts to responders | On-call schedules, escalation policies |
| **RunbookExecutor** | Automates response procedures | Conditional steps, rollback support |
| **CommunicationHub** | Manages stakeholder updates | Status pages, automated updates |
| **PostmortemGenerator** | Captures incident learnings | Timeline reconstruction, action tracking |

---

## 🔍 Detailed Explanation

### The Alert Manager

We start with a sophisticated alert management system that handles detection, deduplication, grouping, and notification.

```go
package incident

import (
    "context"
    "crypto/sha256"
    "encoding/hex"
    "fmt"
    "sync"
    "time"
)

// AlertSeverity defines the severity level of an alert
type AlertSeverity string

const (
    SeverityCritical AlertSeverity = "critical" // P1 - Complete outage
    SeverityHigh     AlertSeverity = "high"     // P2 - Significant degradation
    SeverityMedium   AlertSeverity = "medium"   // P3 - Limited impact
    SeverityLow      AlertSeverity = "low"      // P4 - Minor issue
    SeverityInfo     AlertSeverity = "info"     // Informational only
)

// AlertState represents the current state of an alert
type AlertState string

const (
    AlertFiring    AlertState = "firing"
    AlertPending   AlertState = "pending"
    AlertResolved  AlertState = "resolved"
    AlertSilenced  AlertState = "silenced"
    AlertInhibited AlertState = "inhibited"
)

// Alert represents a single alert instance
type Alert struct {
    ID           string
    Name         string
    Severity     AlertSeverity
    State        AlertState
    Labels       map[string]string
    Annotations  map[string]string
    StartsAt     time.Time
    EndsAt       *time.Time
    Fingerprint  string            // For deduplication
    GeneratorURL string            // Link to metric/dashboard
    Source       string            // Alert source (prometheus, datadog, etc.)

    // Context for debugging
    CurrentValue  float64
    ThresholdValue float64
    Query         string
}

// AlertGroup groups related alerts together
type AlertGroup struct {
    ID        string
    GroupKey  string            // e.g., "service=payment,region=us-east"
    Alerts    []*Alert
    Labels    map[string]string // Common labels
    CreatedAt time.Time
    UpdatedAt time.Time
}

// AlertRule defines when an alert should fire
type AlertRule struct {
    Name        string
    Expression  string            // PromQL or similar
    Duration    time.Duration     // How long condition must be true
    Severity    AlertSeverity
    Labels      map[string]string
    Annotations map[string]string
    Runbook     string            // Link to runbook

    // Routing
    Team        string
    Service     string
    Environment string
}

// AlertManager handles alert lifecycle
type AlertManager struct {
    alerts         map[string]*Alert
    groups         map[string]*AlertGroup
    rules          []*AlertRule
    silences       []*Silence
    inhibitions    []*InhibitionRule
    notifiers      []Notifier
    escalation     *EscalationEngine
    mu             sync.RWMutex

    // Configuration
    groupWait      time.Duration // Wait time before first notification
    groupInterval  time.Duration // Wait time between notifications
    repeatInterval time.Duration // Wait before repeating notification
}

// Silence suppresses alerts matching criteria
type Silence struct {
    ID        string
    Matchers  []LabelMatcher
    StartsAt  time.Time
    EndsAt    time.Time
    CreatedBy string
    Comment   string
}

// LabelMatcher matches alert labels
type LabelMatcher struct {
    Name    string
    Value   string
    IsRegex bool
    IsEqual bool // true for =, false for !=
}

// InhibitionRule prevents alerts when other alerts are firing
type InhibitionRule struct {
    SourceMatchers []LabelMatcher // Alerts that inhibit
    TargetMatchers []LabelMatcher // Alerts that are inhibited
    EqualLabels    []string       // Labels that must match
}

// Notifier sends alert notifications
type Notifier interface {
    Name() string
    Notify(ctx context.Context, alerts []*Alert) error
}

func NewAlertManager(escalation *EscalationEngine) *AlertManager {
    return &AlertManager{
        alerts:         make(map[string]*Alert),
        groups:         make(map[string]*AlertGroup),
        rules:          make([]*AlertRule, 0),
        silences:       make([]*Silence, 0),
        inhibitions:    make([]*InhibitionRule, 0),
        notifiers:      make([]Notifier, 0),
        escalation:     escalation,
        groupWait:      30 * time.Second,
        groupInterval:  5 * time.Minute,
        repeatInterval: 4 * time.Hour,
    }
}

// ReceiveAlert processes an incoming alert
func (am *AlertManager) ReceiveAlert(ctx context.Context, alert *Alert) error {
    // Generate fingerprint for deduplication
    alert.Fingerprint = am.generateFingerprint(alert)

    am.mu.Lock()
    defer am.mu.Unlock()

    // Check if this is an update to existing alert
    existing, exists := am.alerts[alert.Fingerprint]
    if exists {
        return am.updateAlert(existing, alert)
    }

    // Check silences
    if am.isSilenced(alert) {
        alert.State = AlertSilenced
        am.alerts[alert.Fingerprint] = alert
        return nil
    }

    // Check inhibitions
    if am.isInhibited(alert) {
        alert.State = AlertInhibited
        am.alerts[alert.Fingerprint] = alert
        return nil
    }

    // Store new alert
    am.alerts[alert.Fingerprint] = alert

    // Group the alert
    groupKey := am.getGroupKey(alert)
    group, groupExists := am.groups[groupKey]
    if !groupExists {
        group = &AlertGroup{
            ID:        generateID(),
            GroupKey:  groupKey,
            Alerts:    make([]*Alert, 0),
            Labels:    am.getGroupLabels(alert),
            CreatedAt: time.Now(),
        }
        am.groups[groupKey] = group

        // Schedule notification after group wait
        go am.scheduleGroupNotification(groupKey)
    }

    group.Alerts = append(group.Alerts, alert)
    group.UpdatedAt = time.Now()

    return nil
}

func (am *AlertManager) generateFingerprint(alert *Alert) string {
    // Create deterministic fingerprint from alert name and labels
    data := alert.Name
    for k, v := range alert.Labels {
        data += k + v
    }
    hash := sha256.Sum256([]byte(data))
    return hex.EncodeToString(hash[:8])
}

func (am *AlertManager) getGroupKey(alert *Alert) string {
    // Group by service, environment, and alert name
    return fmt.Sprintf("%s:%s:%s",
        alert.Labels["service"],
        alert.Labels["environment"],
        alert.Name,
    )
}

func (am *AlertManager) getGroupLabels(alert *Alert) map[string]string {
    // Extract common labels for the group
    return map[string]string{
        "service":     alert.Labels["service"],
        "environment": alert.Labels["environment"],
    }
}

func (am *AlertManager) isSilenced(alert *Alert) bool {
    now := time.Now()
    for _, silence := range am.silences {
        if now.Before(silence.StartsAt) || now.After(silence.EndsAt) {
            continue
        }
        if am.matchesLabels(alert, silence.Matchers) {
            return true
        }
    }
    return false
}

func (am *AlertManager) isInhibited(alert *Alert) bool {
    for _, rule := range am.inhibitions {
        if !am.matchesLabels(alert, rule.TargetMatchers) {
            continue
        }

        // Check if any inhibiting alert is firing
        for _, other := range am.alerts {
            if other.State != AlertFiring {
                continue
            }
            if !am.matchesLabels(other, rule.SourceMatchers) {
                continue
            }

            // Check that equal labels match
            matches := true
            for _, label := range rule.EqualLabels {
                if alert.Labels[label] != other.Labels[label] {
                    matches = false
                    break
                }
            }
            if matches {
                return true
            }
        }
    }
    return false
}

func (am *AlertManager) matchesLabels(alert *Alert, matchers []LabelMatcher) bool {
    for _, matcher := range matchers {
        value, ok := alert.Labels[matcher.Name]
        if !ok {
            if matcher.IsEqual {
                return false
            }
            continue
        }

        matched := value == matcher.Value
        if matcher.IsRegex {
            // Would use regexp.MatchString in production
            matched = value == matcher.Value
        }

        if matcher.IsEqual && !matched {
            return false
        }
        if !matcher.IsEqual && matched {
            return false
        }
    }
    return true
}

func (am *AlertManager) updateAlert(existing, new *Alert) error {
    if new.State == AlertResolved {
        existing.State = AlertResolved
        existing.EndsAt = new.EndsAt
    } else {
        existing.CurrentValue = new.CurrentValue
    }
    return nil
}

func (am *AlertManager) scheduleGroupNotification(groupKey string) {
    // Wait for additional alerts to be grouped
    time.Sleep(am.groupWait)

    am.mu.RLock()
    group, exists := am.groups[groupKey]
    if !exists {
        am.mu.RUnlock()
        return
    }

    // Collect firing alerts
    firingAlerts := make([]*Alert, 0)
    for _, alert := range group.Alerts {
        if alert.State == AlertFiring {
            firingAlerts = append(firingAlerts, alert)
        }
    }
    am.mu.RUnlock()

    if len(firingAlerts) == 0 {
        return
    }

    // Send to escalation engine
    am.escalation.HandleAlerts(context.Background(), firingAlerts)

    // Notify all registered notifiers
    for _, notifier := range am.notifiers {
        _ = notifier.Notify(context.Background(), firingAlerts)
    }
}

// CreateSilence creates a new silence
func (am *AlertManager) CreateSilence(silence *Silence) error {
    am.mu.Lock()
    defer am.mu.Unlock()

    silence.ID = generateID()
    am.silences = append(am.silences, silence)

    // Update existing alerts that match
    for _, alert := range am.alerts {
        if am.matchesLabels(alert, silence.Matchers) {
            alert.State = AlertSilenced
        }
    }

    return nil
}

// PagerDutyNotifier sends alerts to PagerDuty
type PagerDutyNotifier struct {
    serviceKey  string
    client      HTTPClient
    dedupWindow time.Duration
    sentAlerts  map[string]time.Time
    mu          sync.Mutex
}

type HTTPClient interface {
    Post(url string, contentType string, body []byte) error
}

func (p *PagerDutyNotifier) Name() string {
    return "pagerduty"
}

func (p *PagerDutyNotifier) Notify(ctx context.Context, alerts []*Alert) error {
    p.mu.Lock()
    defer p.mu.Unlock()

    for _, alert := range alerts {
        // Deduplicate within window
        if lastSent, ok := p.sentAlerts[alert.Fingerprint]; ok {
            if time.Since(lastSent) < p.dedupWindow {
                continue
            }
        }

        // Create PagerDuty event
        event := map[string]interface{}{
            "routing_key":  p.serviceKey,
            "event_action": "trigger",
            "dedup_key":    alert.Fingerprint,
            "payload": map[string]interface{}{
                "summary":   fmt.Sprintf("[%s] %s", alert.Severity, alert.Name),
                "severity":  mapSeverity(alert.Severity),
                "source":    alert.Source,
                "timestamp": alert.StartsAt.Format(time.RFC3339),
                "custom_details": map[string]interface{}{
                    "labels":      alert.Labels,
                    "annotations": alert.Annotations,
                    "value":       alert.CurrentValue,
                    "threshold":   alert.ThresholdValue,
                },
            },
            "links": []map[string]string{
                {"href": alert.GeneratorURL, "text": "View Metrics"},
                {"href": alert.Annotations["runbook"], "text": "Runbook"},
            },
        }

        // Send to PagerDuty (simplified)
        _ = event // Would marshal and POST to PagerDuty API

        p.sentAlerts[alert.Fingerprint] = time.Now()
    }

    return nil
}

func mapSeverity(s AlertSeverity) string {
    switch s {
    case SeverityCritical:
        return "critical"
    case SeverityHigh:
        return "error"
    case SeverityMedium:
        return "warning"
    default:
        return "info"
    }
}

// SlackNotifier sends alerts to Slack
type SlackNotifier struct {
    webhookURL string
    channel    string
    client     HTTPClient
}

func (s *SlackNotifier) Name() string {
    return "slack"
}

func (s *SlackNotifier) Notify(ctx context.Context, alerts []*Alert) error {
    // Group by severity for cleaner messages
    bySeverity := make(map[AlertSeverity][]*Alert)
    for _, alert := range alerts {
        bySeverity[alert.Severity] = append(bySeverity[alert.Severity], alert)
    }

    for severity, alertGroup := range bySeverity {
        blocks := []map[string]interface{}{
            {
                "type": "header",
                "text": map[string]string{
                    "type": "plain_text",
                    "text": fmt.Sprintf("%s %d %s Alert(s)", severityEmoji(severity), len(alertGroup), severity),
                },
            },
        }

        for _, alert := range alertGroup {
            blocks = append(blocks, map[string]interface{}{
                "type": "section",
                "text": map[string]string{
                    "type": "mrkdwn",
                    "text": fmt.Sprintf("*%s*\n%s\nValue: %.2f (threshold: %.2f)",
                        alert.Name,
                        alert.Annotations["description"],
                        alert.CurrentValue,
                        alert.ThresholdValue,
                    ),
                },
                "accessory": map[string]interface{}{
                    "type": "button",
                    "text": map[string]string{
                        "type": "plain_text",
                        "text": "View",
                    },
                    "url": alert.GeneratorURL,
                },
            })
        }

        message := map[string]interface{}{
            "channel": s.channel,
            "blocks":  blocks,
        }

        _ = message // Would POST to Slack webhook
    }

    return nil
}

func severityEmoji(s AlertSeverity) string {
    switch s {
    case SeverityCritical:
        return ":rotating_light:"
    case SeverityHigh:
        return ":warning:"
    case SeverityMedium:
        return ":large_yellow_circle:"
    default:
        return ":information_source:"
    }
}
```

### The Incident Manager

The incident manager handles the full incident lifecycle with state machine transitions and role assignments.

```go
package incident

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// IncidentSeverity maps to business impact
type IncidentSeverity int

const (
    SevP1 IncidentSeverity = 1 // Critical - Complete outage
    SevP2 IncidentSeverity = 2 // High - Major feature unavailable
    SevP3 IncidentSeverity = 3 // Medium - Degraded service
    SevP4 IncidentSeverity = 4 // Low - Minor issue
)

// IncidentState represents the lifecycle state
type IncidentState string

const (
    StateTriggered    IncidentState = "triggered"
    StateAcknowledged IncidentState = "acknowledged"
    StateInvestigating IncidentState = "investigating"
    StateMitigating   IncidentState = "mitigating"
    StateMonitoring   IncidentState = "monitoring"
    StateResolved     IncidentState = "resolved"
    StatePostmortem   IncidentState = "postmortem"
    StateClosed       IncidentState = "closed"
)

// IncidentRole defines responsibilities during an incident
type IncidentRole string

const (
    RoleIncidentCommander IncidentRole = "incident_commander"
    RoleTechnicalLead     IncidentRole = "technical_lead"
    RoleCommunicationsLead IncidentRole = "communications_lead"
    RoleScribe            IncidentRole = "scribe"
    RoleSubjectMatterExpert IncidentRole = "sme"
)

// Incident represents a production incident
type Incident struct {
    ID              string
    Title           string
    Summary         string
    Severity        IncidentSeverity
    State           IncidentState
    ImpactedServices []string
    TriggeredBy     string           // Alert ID or user
    TriggeredAt     time.Time
    AcknowledgedAt  *time.Time
    ResolvedAt      *time.Time
    ClosedAt        *time.Time

    // People
    Roles           map[IncidentRole]string // role -> user ID
    Responders      []string

    // Communication
    ChatChannel     string
    ConferenceURL   string
    StatusPageID    string

    // Timeline
    Events          []IncidentEvent
    Actions         []IncidentAction

    // Impact
    CustomerImpact  string
    BusinessImpact  string
    AffectedRegions []string

    // Related
    RelatedAlerts   []string
    RelatedIncidents []string

    // Metrics
    TimeToDetect    time.Duration
    TimeToAcknowledge time.Duration
    TimeToMitigate  time.Duration
    TimeToResolve   time.Duration

    mu              sync.RWMutex
}

// IncidentEvent represents a timeline entry
type IncidentEvent struct {
    ID          string
    Timestamp   time.Time
    Type        EventType
    Description string
    Author      string
    Metadata    map[string]interface{}
}

type EventType string

const (
    EventStateChange   EventType = "state_change"
    EventRoleAssigned  EventType = "role_assigned"
    EventActionTaken   EventType = "action_taken"
    EventMessage       EventType = "message"
    EventMetricChange  EventType = "metric_change"
    EventEscalation    EventType = "escalation"
)

// IncidentAction represents a response action
type IncidentAction struct {
    ID          string
    Description string
    Status      ActionStatus
    AssignedTo  string
    CreatedAt   time.Time
    CompletedAt *time.Time
    Result      string
}

type ActionStatus string

const (
    ActionPending    ActionStatus = "pending"
    ActionInProgress ActionStatus = "in_progress"
    ActionCompleted  ActionStatus = "completed"
    ActionFailed     ActionStatus = "failed"
    ActionSkipped    ActionStatus = "skipped"
)

// IncidentManager handles incident lifecycle
type IncidentManager struct {
    incidents       map[string]*Incident
    alertManager    *AlertManager
    escalation      *EscalationEngine
    communication   *CommunicationHub
    runbooks        *RunbookExecutor
    mu              sync.RWMutex

    // Configuration
    autoCreateChatChannel bool
    autoCreateConference  bool
    severityThresholds    map[AlertSeverity]IncidentSeverity
}

func NewIncidentManager(
    alertManager *AlertManager,
    escalation *EscalationEngine,
    communication *CommunicationHub,
) *IncidentManager {
    return &IncidentManager{
        incidents:     make(map[string]*Incident),
        alertManager:  alertManager,
        escalation:    escalation,
        communication: communication,
        autoCreateChatChannel: true,
        autoCreateConference:  true,
        severityThresholds: map[AlertSeverity]IncidentSeverity{
            SeverityCritical: SevP1,
            SeverityHigh:     SevP2,
            SeverityMedium:   SevP3,
            SeverityLow:      SevP4,
        },
    }
}

// CreateIncident creates a new incident from alerts or manually
func (im *IncidentManager) CreateIncident(ctx context.Context, params IncidentParams) (*Incident, error) {
    im.mu.Lock()
    defer im.mu.Unlock()

    incident := &Incident{
        ID:              generateID(),
        Title:           params.Title,
        Summary:         params.Summary,
        Severity:        params.Severity,
        State:           StateTriggered,
        ImpactedServices: params.Services,
        TriggeredBy:     params.TriggeredBy,
        TriggeredAt:     time.Now(),
        Roles:           make(map[IncidentRole]string),
        Responders:      make([]string, 0),
        Events:          make([]IncidentEvent, 0),
        Actions:         make([]IncidentAction, 0),
        RelatedAlerts:   params.AlertIDs,
    }

    // Add initial event
    incident.addEvent(EventStateChange, "Incident triggered", params.TriggeredBy, nil)

    // Auto-create communication channels for P1/P2
    if params.Severity <= SevP2 && im.autoCreateChatChannel {
        channel, err := im.communication.CreateIncidentChannel(incident)
        if err == nil {
            incident.ChatChannel = channel
        }
    }

    if params.Severity == SevP1 && im.autoCreateConference {
        url, err := im.communication.CreateVideoConference(incident)
        if err == nil {
            incident.ConferenceURL = url
        }
    }

    // Store incident
    im.incidents[incident.ID] = incident

    // Trigger escalation
    go im.escalation.EscalateIncident(ctx, incident)

    // Update status page
    go im.communication.CreateStatusPageIncident(incident)

    return incident, nil
}

type IncidentParams struct {
    Title       string
    Summary     string
    Severity    IncidentSeverity
    Services    []string
    AlertIDs    []string
    TriggeredBy string
}

// Acknowledge marks the incident as acknowledged by a responder
func (im *IncidentManager) Acknowledge(ctx context.Context, incidentID, userID string) error {
    im.mu.Lock()
    defer im.mu.Unlock()

    incident, ok := im.incidents[incidentID]
    if !ok {
        return fmt.Errorf("incident %s not found", incidentID)
    }

    if incident.State != StateTriggered {
        return fmt.Errorf("incident is already acknowledged")
    }

    now := time.Now()
    incident.AcknowledgedAt = &now
    incident.State = StateAcknowledged
    incident.TimeToAcknowledge = now.Sub(incident.TriggeredAt)

    // Add responder if not already present
    incident.addResponder(userID)

    incident.addEvent(EventStateChange, "Incident acknowledged", userID, map[string]interface{}{
        "time_to_acknowledge": incident.TimeToAcknowledge.String(),
    })

    // Notify communication channels
    go im.communication.BroadcastUpdate(incident, fmt.Sprintf(
        "Incident acknowledged by %s after %s",
        userID, incident.TimeToAcknowledge,
    ))

    return nil
}

// AssignRole assigns a role to a user
func (im *IncidentManager) AssignRole(ctx context.Context, incidentID string, role IncidentRole, userID string) error {
    im.mu.Lock()
    defer im.mu.Unlock()

    incident, ok := im.incidents[incidentID]
    if !ok {
        return fmt.Errorf("incident %s not found", incidentID)
    }

    previousAssignee := incident.Roles[role]
    incident.Roles[role] = userID
    incident.addResponder(userID)

    incident.addEvent(EventRoleAssigned, fmt.Sprintf("%s assigned to %s", role, userID), "system", map[string]interface{}{
        "role":             role,
        "new_assignee":     userID,
        "previous_assignee": previousAssignee,
    })

    go im.communication.BroadcastUpdate(incident, fmt.Sprintf(
        "%s role assigned to %s", role, userID,
    ))

    return nil
}

// TransitionState moves the incident to a new state
func (im *IncidentManager) TransitionState(ctx context.Context, incidentID string, newState IncidentState, userID, reason string) error {
    im.mu.Lock()
    defer im.mu.Unlock()

    incident, ok := im.incidents[incidentID]
    if !ok {
        return fmt.Errorf("incident %s not found", incidentID)
    }

    // Validate state transition
    if !im.isValidTransition(incident.State, newState) {
        return fmt.Errorf("invalid transition from %s to %s", incident.State, newState)
    }

    oldState := incident.State
    incident.State = newState

    // Update timestamps
    now := time.Now()
    switch newState {
    case StateResolved:
        incident.ResolvedAt = &now
        incident.TimeToResolve = now.Sub(incident.TriggeredAt)
    case StateClosed:
        incident.ClosedAt = &now
    }

    incident.addEvent(EventStateChange, fmt.Sprintf(
        "State changed from %s to %s: %s", oldState, newState, reason,
    ), userID, nil)

    // Notify
    go im.communication.BroadcastUpdate(incident, fmt.Sprintf(
        "Incident %s: %s", newState, reason,
    ))

    // Update status page
    go im.communication.UpdateStatusPageIncident(incident)

    return nil
}

func (im *IncidentManager) isValidTransition(from, to IncidentState) bool {
    validTransitions := map[IncidentState][]IncidentState{
        StateTriggered:     {StateAcknowledged, StateResolved}, // Can resolve directly if false positive
        StateAcknowledged:  {StateInvestigating},
        StateInvestigating: {StateMitigating, StateResolved},
        StateMitigating:    {StateMonitoring, StateInvestigating}, // Can go back
        StateMonitoring:    {StateResolved, StateMitigating},     // Can go back if issue returns
        StateResolved:      {StatePostmortem, StateInvestigating}, // Can reopen
        StatePostmortem:    {StateClosed},
    }

    for _, valid := range validTransitions[from] {
        if valid == to {
            return true
        }
    }
    return false
}

// AddAction adds an action to the incident
func (im *IncidentManager) AddAction(ctx context.Context, incidentID string, action IncidentAction) error {
    im.mu.Lock()
    defer im.mu.Unlock()

    incident, ok := im.incidents[incidentID]
    if !ok {
        return fmt.Errorf("incident %s not found", incidentID)
    }

    action.ID = generateID()
    action.CreatedAt = time.Now()
    action.Status = ActionPending
    incident.Actions = append(incident.Actions, action)

    incident.addEvent(EventActionTaken, fmt.Sprintf(
        "Action created: %s (assigned to %s)", action.Description, action.AssignedTo,
    ), "system", nil)

    return nil
}

// UpdateActionStatus updates the status of an action
func (im *IncidentManager) UpdateActionStatus(ctx context.Context, incidentID, actionID string, status ActionStatus, result string) error {
    im.mu.Lock()
    defer im.mu.Unlock()

    incident, ok := im.incidents[incidentID]
    if !ok {
        return fmt.Errorf("incident %s not found", incidentID)
    }

    for i, action := range incident.Actions {
        if action.ID == actionID {
            incident.Actions[i].Status = status
            incident.Actions[i].Result = result
            if status == ActionCompleted || status == ActionFailed {
                now := time.Now()
                incident.Actions[i].CompletedAt = &now
            }

            incident.addEvent(EventActionTaken, fmt.Sprintf(
                "Action '%s' status: %s - %s", action.Description, status, result,
            ), "system", nil)

            return nil
        }
    }

    return fmt.Errorf("action %s not found", actionID)
}

// GetIncidentTimeline returns the full event timeline
func (im *IncidentManager) GetIncidentTimeline(incidentID string) ([]IncidentEvent, error) {
    im.mu.RLock()
    defer im.mu.RUnlock()

    incident, ok := im.incidents[incidentID]
    if !ok {
        return nil, fmt.Errorf("incident %s not found", incidentID)
    }

    return incident.Events, nil
}

func (i *Incident) addEvent(eventType EventType, description, author string, metadata map[string]interface{}) {
    i.Events = append(i.Events, IncidentEvent{
        ID:          generateID(),
        Timestamp:   time.Now(),
        Type:        eventType,
        Description: description,
        Author:      author,
        Metadata:    metadata,
    })
}

func (i *Incident) addResponder(userID string) {
    for _, r := range i.Responders {
        if r == userID {
            return
        }
    }
    i.Responders = append(i.Responders, userID)
}
```

### The Escalation Engine

The escalation engine handles on-call schedules, escalation policies, and notification routing.

```go
package incident

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// EscalationPolicy defines how to escalate alerts
type EscalationPolicy struct {
    ID          string
    Name        string
    Description string
    Rules       []EscalationRule
    RepeatCount int           // How many times to cycle through rules
    RepeatDelay time.Duration // Delay before repeating
}

// EscalationRule defines a single escalation step
type EscalationRule struct {
    Delay    time.Duration // Delay before this rule activates
    Targets  []EscalationTarget
    Notify   []NotificationChannel
}

// EscalationTarget defines who to notify
type EscalationTarget struct {
    Type     TargetType
    ID       string     // User ID, schedule ID, or team ID
    Priority int        // Lower = higher priority
}

type TargetType string

const (
    TargetUser     TargetType = "user"
    TargetSchedule TargetType = "schedule"
    TargetTeam     TargetType = "team"
)

// NotificationChannel defines how to notify
type NotificationChannel struct {
    Type     ChannelType
    Address  string
    Timeout  time.Duration
}

type ChannelType string

const (
    ChannelPush      ChannelType = "push"
    ChannelSMS       ChannelType = "sms"
    ChannelPhone     ChannelType = "phone"
    ChannelEmail     ChannelType = "email"
    ChannelSlack     ChannelType = "slack"
    ChannelPagerDuty ChannelType = "pagerduty"
)

// OnCallSchedule defines who is on-call when
type OnCallSchedule struct {
    ID             string
    Name           string
    TimeZone       string
    Layers         []ScheduleLayer
    FinalSchedule  []ScheduleEntry
}

// ScheduleLayer defines a rotation layer
type ScheduleLayer struct {
    ID              string
    Name            string
    RotationType    RotationType
    RotationLength  int           // In units of RotationType
    HandoffTime     time.Duration // Time of day for handoff
    Users           []string
    Restrictions    []TimeRestriction
}

type RotationType string

const (
    RotationDaily  RotationType = "daily"
    RotationWeekly RotationType = "weekly"
    RotationCustom RotationType = "custom"
)

// TimeRestriction limits when a layer is active
type TimeRestriction struct {
    StartDay  time.Weekday
    EndDay    time.Weekday
    StartTime time.Duration // From midnight
    EndTime   time.Duration
}

// ScheduleEntry represents who is on-call during a time range
type ScheduleEntry struct {
    UserID  string
    Start   time.Time
    End     time.Time
    LayerID string
}

// EscalationState tracks active escalations
type EscalationState struct {
    ID              string
    AlertFingerprint string
    IncidentID      string
    PolicyID        string
    CurrentStep     int
    RepeatCount     int
    StartedAt       time.Time
    AcknowledgedAt  *time.Time
    AcknowledgedBy  string
    Notifications   []NotificationAttempt
    Status          EscalationStatus
}

type EscalationStatus string

const (
    EscalationActive       EscalationStatus = "active"
    EscalationAcknowledged EscalationStatus = "acknowledged"
    EscalationResolved     EscalationStatus = "resolved"
    EscalationExpired      EscalationStatus = "expired"
)

type NotificationAttempt struct {
    Target    EscalationTarget
    Channel   NotificationChannel
    Timestamp time.Time
    Success   bool
    Error     string
}

// EscalationEngine handles alert escalation
type EscalationEngine struct {
    policies       map[string]*EscalationPolicy
    schedules      map[string]*OnCallSchedule
    activeEscalations map[string]*EscalationState
    userNotifier   UserNotifier
    mu             sync.RWMutex

    // Service to policy mapping
    servicePolicies map[string]string
}

// UserNotifier handles sending notifications to users
type UserNotifier interface {
    NotifyUser(ctx context.Context, userID string, channel NotificationChannel, message NotificationMessage) error
    GetUserPreferences(userID string) (*UserNotificationPreferences, error)
}

type NotificationMessage struct {
    Title       string
    Body        string
    Severity    AlertSeverity
    URL         string
    IncidentID  string
    AlertIDs    []string
}

type UserNotificationPreferences struct {
    PrimaryChannel   ChannelType
    FallbackChannels []ChannelType
    QuietHours       *TimeRestriction
    DoNotDisturb     bool
}

func NewEscalationEngine(notifier UserNotifier) *EscalationEngine {
    return &EscalationEngine{
        policies:          make(map[string]*EscalationPolicy),
        schedules:         make(map[string]*OnCallSchedule),
        activeEscalations: make(map[string]*EscalationState),
        userNotifier:      notifier,
        servicePolicies:   make(map[string]string),
    }
}

// HandleAlerts processes new alerts and triggers escalation
func (e *EscalationEngine) HandleAlerts(ctx context.Context, alerts []*Alert) {
    for _, alert := range alerts {
        // Get policy for this alert's service
        policyID := e.getPolicy(alert.Labels["service"])
        if policyID == "" {
            continue // No escalation policy for this service
        }

        e.mu.Lock()

        // Check if escalation is already active for this alert
        if state, exists := e.activeEscalations[alert.Fingerprint]; exists {
            if state.Status == EscalationActive {
                e.mu.Unlock()
                continue // Already escalating
            }
        }

        // Create new escalation state
        state := &EscalationState{
            ID:               generateID(),
            AlertFingerprint: alert.Fingerprint,
            PolicyID:         policyID,
            CurrentStep:      0,
            StartedAt:        time.Now(),
            Notifications:    make([]NotificationAttempt, 0),
            Status:           EscalationActive,
        }

        e.activeEscalations[alert.Fingerprint] = state
        e.mu.Unlock()

        // Start escalation in background
        go e.runEscalation(ctx, state, alert)
    }
}

// EscalateIncident handles incident-level escalation
func (e *EscalationEngine) EscalateIncident(ctx context.Context, incident *Incident) {
    // Get policy based on impacted services
    var policyID string
    for _, service := range incident.ImpactedServices {
        if pid := e.getPolicy(service); pid != "" {
            policyID = pid
            break
        }
    }

    if policyID == "" {
        return
    }

    e.mu.Lock()
    state := &EscalationState{
        ID:            generateID(),
        IncidentID:    incident.ID,
        PolicyID:      policyID,
        CurrentStep:   0,
        StartedAt:     time.Now(),
        Notifications: make([]NotificationAttempt, 0),
        Status:        EscalationActive,
    }
    e.activeEscalations[incident.ID] = state
    e.mu.Unlock()

    // Create notification message
    message := NotificationMessage{
        Title:      fmt.Sprintf("[P%d] %s", incident.Severity, incident.Title),
        Body:       incident.Summary,
        Severity:   e.incidentToAlertSeverity(incident.Severity),
        IncidentID: incident.ID,
    }

    go e.runIncidentEscalation(ctx, state, message)
}

func (e *EscalationEngine) runEscalation(ctx context.Context, state *EscalationState, alert *Alert) {
    e.mu.RLock()
    policy := e.policies[state.PolicyID]
    e.mu.RUnlock()

    if policy == nil {
        return
    }

    message := NotificationMessage{
        Title:    fmt.Sprintf("[%s] %s", alert.Severity, alert.Name),
        Body:     alert.Annotations["description"],
        Severity: alert.Severity,
        URL:      alert.GeneratorURL,
        AlertIDs: []string{alert.Fingerprint},
    }

    for repeat := 0; repeat <= policy.RepeatCount; repeat++ {
        for step, rule := range policy.Rules {
            // Check if acknowledged
            e.mu.RLock()
            status := state.Status
            e.mu.RUnlock()

            if status != EscalationActive {
                return
            }

            // Wait for rule delay (relative to previous step)
            if step > 0 || repeat > 0 {
                select {
                case <-ctx.Done():
                    return
                case <-time.After(rule.Delay):
                }
            }

            // Update current step
            e.mu.Lock()
            state.CurrentStep = step
            state.RepeatCount = repeat
            e.mu.Unlock()

            // Notify targets
            e.notifyTargets(ctx, state, rule, message)
        }

        // Wait before repeating
        if repeat < policy.RepeatCount {
            select {
            case <-ctx.Done():
                return
            case <-time.After(policy.RepeatDelay):
            }
        }
    }

    // Escalation exhausted without acknowledgment
    e.mu.Lock()
    state.Status = EscalationExpired
    e.mu.Unlock()
}

func (e *EscalationEngine) runIncidentEscalation(ctx context.Context, state *EscalationState, message NotificationMessage) {
    e.mu.RLock()
    policy := e.policies[state.PolicyID]
    e.mu.RUnlock()

    if policy == nil {
        return
    }

    // For incidents, we escalate more aggressively
    for step, rule := range policy.Rules {
        e.mu.RLock()
        status := state.Status
        e.mu.RUnlock()

        if status != EscalationActive {
            return
        }

        // Notify all targets at this step
        e.notifyTargets(ctx, state, rule, message)

        // Wait for acknowledgment
        select {
        case <-ctx.Done():
            return
        case <-time.After(rule.Delay):
        }

        e.mu.Lock()
        state.CurrentStep = step + 1
        e.mu.Unlock()
    }
}

func (e *EscalationEngine) notifyTargets(ctx context.Context, state *EscalationState, rule EscalationRule, message NotificationMessage) {
    for _, target := range rule.Targets {
        users := e.resolveTarget(target)

        for _, userID := range users {
            for _, channel := range rule.Notify {
                attempt := NotificationAttempt{
                    Target:    target,
                    Channel:   channel,
                    Timestamp: time.Now(),
                }

                err := e.userNotifier.NotifyUser(ctx, userID, channel, message)
                if err != nil {
                    attempt.Success = false
                    attempt.Error = err.Error()
                } else {
                    attempt.Success = true
                }

                e.mu.Lock()
                state.Notifications = append(state.Notifications, attempt)
                e.mu.Unlock()

                if attempt.Success {
                    break // Move to next user on success
                }
            }
        }
    }
}

func (e *EscalationEngine) resolveTarget(target EscalationTarget) []string {
    switch target.Type {
    case TargetUser:
        return []string{target.ID}
    case TargetSchedule:
        return e.getOnCallUsers(target.ID)
    case TargetTeam:
        return e.getTeamMembers(target.ID)
    default:
        return nil
    }
}

func (e *EscalationEngine) getOnCallUsers(scheduleID string) []string {
    e.mu.RLock()
    schedule, ok := e.schedules[scheduleID]
    e.mu.RUnlock()

    if !ok {
        return nil
    }

    // Find who is on-call right now
    now := time.Now()
    var onCallUsers []string

    for _, entry := range schedule.FinalSchedule {
        if now.After(entry.Start) && now.Before(entry.End) {
            onCallUsers = append(onCallUsers, entry.UserID)
        }
    }

    return onCallUsers
}

func (e *EscalationEngine) getTeamMembers(teamID string) []string {
    // Would look up team membership from user service
    return nil
}

func (e *EscalationEngine) getPolicy(service string) string {
    e.mu.RLock()
    defer e.mu.RUnlock()
    return e.servicePolicies[service]
}

// Acknowledge acknowledges an escalation
func (e *EscalationEngine) Acknowledge(fingerprint, userID string) error {
    e.mu.Lock()
    defer e.mu.Unlock()

    state, ok := e.activeEscalations[fingerprint]
    if !ok {
        return fmt.Errorf("escalation not found")
    }

    if state.Status != EscalationActive {
        return fmt.Errorf("escalation is not active")
    }

    now := time.Now()
    state.AcknowledgedAt = &now
    state.AcknowledgedBy = userID
    state.Status = EscalationAcknowledged

    return nil
}

func (e *EscalationEngine) incidentToAlertSeverity(s IncidentSeverity) AlertSeverity {
    switch s {
    case SevP1:
        return SeverityCritical
    case SevP2:
        return SeverityHigh
    case SevP3:
        return SeverityMedium
    default:
        return SeverityLow
    }
}

// RegisterSchedule adds or updates an on-call schedule
func (e *EscalationEngine) RegisterSchedule(schedule *OnCallSchedule) {
    e.mu.Lock()
    defer e.mu.Unlock()

    // Calculate final schedule from layers
    schedule.FinalSchedule = e.calculateFinalSchedule(schedule)
    e.schedules[schedule.ID] = schedule
}

func (e *EscalationEngine) calculateFinalSchedule(schedule *OnCallSchedule) []ScheduleEntry {
    // Calculate the next 4 weeks of schedule
    entries := make([]ScheduleEntry, 0)
    now := time.Now()
    end := now.Add(4 * 7 * 24 * time.Hour)

    for _, layer := range schedule.Layers {
        layerEntries := e.calculateLayerEntries(layer, now, end)
        entries = append(entries, layerEntries...)
    }

    // Merge overlapping entries (later layers override earlier)
    // Simplified - would need proper interval merging
    return entries
}

func (e *EscalationEngine) calculateLayerEntries(layer ScheduleLayer, start, end time.Time) []ScheduleEntry {
    entries := make([]ScheduleEntry, 0)
    current := start
    userIndex := 0

    for current.Before(end) {
        var entryEnd time.Time

        switch layer.RotationType {
        case RotationDaily:
            entryEnd = current.Add(time.Duration(layer.RotationLength) * 24 * time.Hour)
        case RotationWeekly:
            entryEnd = current.Add(time.Duration(layer.RotationLength) * 7 * 24 * time.Hour)
        default:
            entryEnd = current.Add(24 * time.Hour)
        }

        if entryEnd.After(end) {
            entryEnd = end
        }

        entries = append(entries, ScheduleEntry{
            UserID:  layer.Users[userIndex%len(layer.Users)],
            Start:   current,
            End:     entryEnd,
            LayerID: layer.ID,
        })

        current = entryEnd
        userIndex++
    }

    return entries
}
```

### The Runbook Executor

The runbook executor automates incident response procedures with conditional logic and rollback support.

```go
package incident

import (
    "context"
    "fmt"
    "sync"
    "time"
)

// Runbook defines automated response procedures
type Runbook struct {
    ID          string
    Name        string
    Description string
    Triggers    []RunbookTrigger    // When to auto-execute
    Steps       []RunbookStep
    Timeout     time.Duration
    Rollback    []RunbookStep       // Rollback steps if execution fails
    RequiresApproval bool
    Tags        []string
    Owner       string
    Version     int
    UpdatedAt   time.Time
}

// RunbookTrigger defines when a runbook should auto-execute
type RunbookTrigger struct {
    Type       TriggerType
    Conditions map[string]string
}

type TriggerType string

const (
    TriggerOnAlert    TriggerType = "alert"
    TriggerOnIncident TriggerType = "incident"
    TriggerManual     TriggerType = "manual"
    TriggerScheduled  TriggerType = "scheduled"
)

// RunbookStep defines a single step in a runbook
type RunbookStep struct {
    ID          string
    Name        string
    Description string
    Type        StepType
    Config      map[string]interface{}
    Timeout     time.Duration
    OnFailure   FailureAction
    Condition   *StepCondition        // Only execute if condition is met
    Retry       *RetryConfig
}

type StepType string

const (
    StepHTTP        StepType = "http"         // Make HTTP request
    StepScript      StepType = "script"       // Run shell script
    StepKubernetes  StepType = "kubernetes"   // K8s operation (scale, restart)
    StepDatabase    StepType = "database"     // Database operation
    StepNotify      StepType = "notify"       // Send notification
    StepWait        StepType = "wait"         // Wait for duration
    StepApproval    StepType = "approval"     // Wait for human approval
    StepSubrunbook  StepType = "subrunbook"   // Execute another runbook
    StepMetricCheck StepType = "metric_check" // Check metric value
)

type FailureAction string

const (
    FailureContinue FailureAction = "continue" // Log and continue
    FailureStop     FailureAction = "stop"     // Stop execution
    FailureRollback FailureAction = "rollback" // Execute rollback steps
    FailureRetry    FailureAction = "retry"    // Retry with backoff
)

// StepCondition defines when a step should execute
type StepCondition struct {
    Type       ConditionType
    Expression string
    Variables  map[string]string
}

type ConditionType string

const (
    ConditionAlways      ConditionType = "always"
    ConditionPreviousOK  ConditionType = "previous_ok"
    ConditionExpression  ConditionType = "expression"
    ConditionMetricValue ConditionType = "metric_value"
)

type RetryConfig struct {
    MaxAttempts int
    Delay       time.Duration
    BackoffRate float64
}

// RunbookExecution tracks a runbook execution
type RunbookExecution struct {
    ID           string
    RunbookID    string
    RunbookVersion int
    IncidentID   string
    TriggeredBy  string
    StartedAt    time.Time
    CompletedAt  *time.Time
    Status       ExecutionStatus
    CurrentStep  int
    StepResults  []StepResult
    Variables    map[string]interface{}
    Error        string
}

type ExecutionStatus string

const (
    ExecPending    ExecutionStatus = "pending"
    ExecRunning    ExecutionStatus = "running"
    ExecPaused     ExecutionStatus = "paused"
    ExecWaiting    ExecutionStatus = "waiting_approval"
    ExecCompleted  ExecutionStatus = "completed"
    ExecFailed     ExecutionStatus = "failed"
    ExecRolledBack ExecutionStatus = "rolled_back"
    ExecCancelled  ExecutionStatus = "cancelled"
)

type StepResult struct {
    StepID      string
    StepName    string
    StartedAt   time.Time
    CompletedAt *time.Time
    Status      StepStatus
    Output      map[string]interface{}
    Error       string
    Attempts    int
}

type StepStatus string

const (
    StepPending   StepStatus = "pending"
    StepRunning   StepStatus = "running"
    StepCompleted StepStatus = "completed"
    StepFailed    StepStatus = "failed"
    StepSkipped   StepStatus = "skipped"
)

// RunbookExecutor executes runbooks
type RunbookExecutor struct {
    runbooks     map[string]*Runbook
    executions   map[string]*RunbookExecution
    stepHandlers map[StepType]StepHandler
    mu           sync.RWMutex

    // Dependencies
    httpClient   HTTPClient
    k8sClient    KubernetesClient
    dbClient     DatabaseClient
    notifier     UserNotifier
    metricClient MetricClient
}

// StepHandler handles a specific step type
type StepHandler interface {
    Execute(ctx context.Context, step RunbookStep, variables map[string]interface{}) (map[string]interface{}, error)
    Validate(step RunbookStep) error
}

type KubernetesClient interface {
    ScaleDeployment(namespace, name string, replicas int) error
    RollbackDeployment(namespace, name string) error
    RestartPods(namespace, labelSelector string) error
}

type DatabaseClient interface {
    ExecuteQuery(query string, args ...interface{}) error
    ToggleFeatureFlag(flag string, enabled bool) error
}

type MetricClient interface {
    GetMetricValue(query string, at time.Time) (float64, error)
    GetMetricRange(query string, start, end time.Time) ([]MetricSample, error)
}

type MetricSample struct {
    Timestamp time.Time
    Value     float64
}

func NewRunbookExecutor() *RunbookExecutor {
    executor := &RunbookExecutor{
        runbooks:     make(map[string]*Runbook),
        executions:   make(map[string]*RunbookExecution),
        stepHandlers: make(map[StepType]StepHandler),
    }

    // Register default step handlers
    executor.registerDefaultHandlers()

    return executor
}

func (e *RunbookExecutor) registerDefaultHandlers() {
    e.stepHandlers[StepHTTP] = &HTTPStepHandler{client: e.httpClient}
    e.stepHandlers[StepNotify] = &NotifyStepHandler{notifier: e.notifier}
    e.stepHandlers[StepWait] = &WaitStepHandler{}
    e.stepHandlers[StepMetricCheck] = &MetricCheckHandler{client: e.metricClient}
}

// RegisterRunbook adds a runbook to the executor
func (e *RunbookExecutor) RegisterRunbook(runbook *Runbook) error {
    e.mu.Lock()
    defer e.mu.Unlock()

    // Validate runbook
    for _, step := range runbook.Steps {
        handler, ok := e.stepHandlers[step.Type]
        if !ok {
            return fmt.Errorf("unknown step type: %s", step.Type)
        }
        if err := handler.Validate(step); err != nil {
            return fmt.Errorf("invalid step %s: %w", step.ID, err)
        }
    }

    e.runbooks[runbook.ID] = runbook
    return nil
}

// Execute runs a runbook
func (e *RunbookExecutor) Execute(ctx context.Context, runbookID string, params ExecutionParams) (*RunbookExecution, error) {
    e.mu.RLock()
    runbook, ok := e.runbooks[runbookID]
    e.mu.RUnlock()

    if !ok {
        return nil, fmt.Errorf("runbook %s not found", runbookID)
    }

    // Create execution record
    execution := &RunbookExecution{
        ID:             generateID(),
        RunbookID:      runbookID,
        RunbookVersion: runbook.Version,
        IncidentID:     params.IncidentID,
        TriggeredBy:    params.TriggeredBy,
        StartedAt:      time.Now(),
        Status:         ExecPending,
        StepResults:    make([]StepResult, len(runbook.Steps)),
        Variables:      params.Variables,
    }

    // Initialize step results
    for i, step := range runbook.Steps {
        execution.StepResults[i] = StepResult{
            StepID:   step.ID,
            StepName: step.Name,
            Status:   StepPending,
        }
    }

    e.mu.Lock()
    e.executions[execution.ID] = execution
    e.mu.Unlock()

    // Check if approval is required
    if runbook.RequiresApproval {
        execution.Status = ExecWaiting
        return execution, nil // Caller must approve to continue
    }

    // Execute asynchronously
    go e.executeRunbook(ctx, runbook, execution)

    return execution, nil
}

type ExecutionParams struct {
    IncidentID  string
    TriggeredBy string
    Variables   map[string]interface{}
}

// Approve approves a waiting execution
func (e *RunbookExecutor) Approve(ctx context.Context, executionID, approverID string) error {
    e.mu.Lock()
    execution, ok := e.executions[executionID]
    if !ok {
        e.mu.Unlock()
        return fmt.Errorf("execution %s not found", executionID)
    }

    if execution.Status != ExecWaiting {
        e.mu.Unlock()
        return fmt.Errorf("execution is not waiting for approval")
    }

    execution.Status = ExecRunning
    runbook := e.runbooks[execution.RunbookID]
    e.mu.Unlock()

    go e.executeRunbook(ctx, runbook, execution)

    return nil
}

func (e *RunbookExecutor) executeRunbook(ctx context.Context, runbook *Runbook, execution *RunbookExecution) {
    // Set up timeout
    if runbook.Timeout > 0 {
        var cancel context.CancelFunc
        ctx, cancel = context.WithTimeout(ctx, runbook.Timeout)
        defer cancel()
    }

    e.mu.Lock()
    execution.Status = ExecRunning
    e.mu.Unlock()

    var lastError error

    for i, step := range runbook.Steps {
        select {
        case <-ctx.Done():
            e.failExecution(execution, ctx.Err())
            return
        default:
        }

        // Check condition
        if step.Condition != nil && !e.evaluateCondition(step.Condition, execution) {
            execution.StepResults[i].Status = StepSkipped
            continue
        }

        e.mu.Lock()
        execution.CurrentStep = i
        execution.StepResults[i].StartedAt = time.Now()
        execution.StepResults[i].Status = StepRunning
        e.mu.Unlock()

        // Execute step
        output, err := e.executeStep(ctx, step, execution.Variables)

        now := time.Now()
        e.mu.Lock()
        execution.StepResults[i].CompletedAt = &now
        execution.StepResults[i].Output = output
        e.mu.Unlock()

        if err != nil {
            lastError = err
            execution.StepResults[i].Error = err.Error()
            execution.StepResults[i].Status = StepFailed

            switch step.OnFailure {
            case FailureContinue:
                continue
            case FailureStop:
                e.failExecution(execution, err)
                return
            case FailureRollback:
                e.executeRollback(ctx, runbook, execution)
                return
            case FailureRetry:
                if step.Retry != nil {
                    success := e.retryStep(ctx, step, execution, i)
                    if !success {
                        e.failExecution(execution, err)
                        return
                    }
                }
            }
        } else {
            execution.StepResults[i].Status = StepCompleted

            // Merge output into variables for subsequent steps
            for k, v := range output {
                execution.Variables[k] = v
            }
        }
    }

    // Complete execution
    now := time.Now()
    e.mu.Lock()
    execution.CompletedAt = &now
    if lastError != nil {
        execution.Status = ExecCompleted // Completed with some failures
    } else {
        execution.Status = ExecCompleted
    }
    e.mu.Unlock()
}

func (e *RunbookExecutor) executeStep(ctx context.Context, step RunbookStep, variables map[string]interface{}) (map[string]interface{}, error) {
    handler, ok := e.stepHandlers[step.Type]
    if !ok {
        return nil, fmt.Errorf("no handler for step type: %s", step.Type)
    }

    // Set step timeout
    if step.Timeout > 0 {
        var cancel context.CancelFunc
        ctx, cancel = context.WithTimeout(ctx, step.Timeout)
        defer cancel()
    }

    return handler.Execute(ctx, step, variables)
}

func (e *RunbookExecutor) evaluateCondition(condition *StepCondition, execution *RunbookExecution) bool {
    switch condition.Type {
    case ConditionAlways:
        return true
    case ConditionPreviousOK:
        if execution.CurrentStep == 0 {
            return true
        }
        return execution.StepResults[execution.CurrentStep-1].Status == StepCompleted
    case ConditionExpression:
        // Would evaluate expression against variables
        return true
    default:
        return true
    }
}

func (e *RunbookExecutor) retryStep(ctx context.Context, step RunbookStep, execution *RunbookExecution, stepIndex int) bool {
    delay := step.Retry.Delay

    for attempt := 1; attempt <= step.Retry.MaxAttempts; attempt++ {
        select {
        case <-ctx.Done():
            return false
        case <-time.After(delay):
        }

        execution.StepResults[stepIndex].Attempts = attempt
        output, err := e.executeStep(ctx, step, execution.Variables)

        if err == nil {
            execution.StepResults[stepIndex].Status = StepCompleted
            execution.StepResults[stepIndex].Output = output
            return true
        }

        execution.StepResults[stepIndex].Error = err.Error()
        delay = time.Duration(float64(delay) * step.Retry.BackoffRate)
    }

    return false
}

func (e *RunbookExecutor) executeRollback(ctx context.Context, runbook *Runbook, execution *RunbookExecution) {
    for _, step := range runbook.Rollback {
        _, _ = e.executeStep(ctx, step, execution.Variables)
    }

    e.mu.Lock()
    execution.Status = ExecRolledBack
    e.mu.Unlock()
}

func (e *RunbookExecutor) failExecution(execution *RunbookExecution, err error) {
    now := time.Now()
    e.mu.Lock()
    execution.Status = ExecFailed
    execution.CompletedAt = &now
    execution.Error = err.Error()
    e.mu.Unlock()
}

// HTTPStepHandler handles HTTP request steps
type HTTPStepHandler struct {
    client HTTPClient
}

func (h *HTTPStepHandler) Execute(ctx context.Context, step RunbookStep, variables map[string]interface{}) (map[string]interface{}, error) {
    url := step.Config["url"].(string)
    method := step.Config["method"].(string)

    // Would make actual HTTP request
    _ = url
    _ = method

    return map[string]interface{}{
        "status_code": 200,
        "response":    "OK",
    }, nil
}

func (h *HTTPStepHandler) Validate(step RunbookStep) error {
    if _, ok := step.Config["url"]; !ok {
        return fmt.Errorf("url is required")
    }
    return nil
}

// WaitStepHandler handles wait steps
type WaitStepHandler struct{}

func (h *WaitStepHandler) Execute(ctx context.Context, step RunbookStep, variables map[string]interface{}) (map[string]interface{}, error) {
    duration := step.Config["duration"].(time.Duration)

    select {
    case <-ctx.Done():
        return nil, ctx.Err()
    case <-time.After(duration):
        return nil, nil
    }
}

func (h *WaitStepHandler) Validate(step RunbookStep) error {
    if _, ok := step.Config["duration"]; !ok {
        return fmt.Errorf("duration is required")
    }
    return nil
}

// MetricCheckHandler handles metric check steps
type MetricCheckHandler struct {
    client MetricClient
}

func (h *MetricCheckHandler) Execute(ctx context.Context, step RunbookStep, variables map[string]interface{}) (map[string]interface{}, error) {
    query := step.Config["query"].(string)
    threshold := step.Config["threshold"].(float64)
    operator := step.Config["operator"].(string)

    value, err := h.client.GetMetricValue(query, time.Now())
    if err != nil {
        return nil, err
    }

    var passed bool
    switch operator {
    case "lt":
        passed = value < threshold
    case "lte":
        passed = value <= threshold
    case "gt":
        passed = value > threshold
    case "gte":
        passed = value >= threshold
    case "eq":
        passed = value == threshold
    }

    if !passed {
        return nil, fmt.Errorf("metric check failed: %f %s %f", value, operator, threshold)
    }

    return map[string]interface{}{
        "value":  value,
        "passed": passed,
    }, nil
}

func (h *MetricCheckHandler) Validate(step RunbookStep) error {
    required := []string{"query", "threshold", "operator"}
    for _, field := range required {
        if _, ok := step.Config[field]; !ok {
            return fmt.Errorf("%s is required", field)
        }
    }
    return nil
}

// NotifyStepHandler handles notification steps
type NotifyStepHandler struct {
    notifier UserNotifier
}

func (h *NotifyStepHandler) Execute(ctx context.Context, step RunbookStep, variables map[string]interface{}) (map[string]interface{}, error) {
    users := step.Config["users"].([]string)
    message := step.Config["message"].(string)

    for _, userID := range users {
        channel := NotificationChannel{
            Type: ChannelSlack,
        }
        msg := NotificationMessage{
            Title: "Runbook Notification",
            Body:  message,
        }
        _ = h.notifier.NotifyUser(ctx, userID, channel, msg)
    }

    return nil, nil
}

func (h *NotifyStepHandler) Validate(step RunbookStep) error {
    return nil
}
```

### The Postmortem Generator

The postmortem generator helps capture learnings from incidents with templates and action tracking.

```go
package incident

import (
    "context"
    "fmt"
    "sort"
    "strings"
    "sync"
    "time"
)

// Postmortem represents a post-incident review document
type Postmortem struct {
    ID              string
    IncidentID      string
    Title           string
    Status          PostmortemStatus
    Authors         []string
    Reviewers       []string
    CreatedAt       time.Time
    PublishedAt     *time.Time

    // Incident Summary
    IncidentSummary IncidentSummary
    Timeline        []TimelineEntry
    RootCauses      []RootCause
    ContributingFactors []ContributingFactor

    // Analysis
    Detection       DetectionAnalysis
    Response        ResponseAnalysis
    Resolution      ResolutionAnalysis

    // Actions
    ActionItems     []ActionItem

    // Metrics
    ImpactMetrics   ImpactMetrics

    // Lessons
    LessonsLearned  []Lesson
    WhatWorked      []string
    WhatDidntWork   []string

    // For tracking edits
    Revisions       []Revision
}

type PostmortemStatus string

const (
    PMDraft      PostmortemStatus = "draft"
    PMInReview   PostmortemStatus = "in_review"
    PMPublished  PostmortemStatus = "published"
)

type IncidentSummary struct {
    Description    string
    CustomerImpact string
    Severity       IncidentSeverity
    Duration       time.Duration
    AffectedUsers  int64
    AffectedRegions []string
}

type TimelineEntry struct {
    Timestamp   time.Time
    Description string
    Type        TimelineEntryType
    Actor       string
    Automated   bool
}

type TimelineEntryType string

const (
    TimelineAlert      TimelineEntryType = "alert"
    TimelineAction     TimelineEntryType = "action"
    TimelineMitigation TimelineEntryType = "mitigation"
    TimelineEscalation TimelineEntryType = "escalation"
    TimelineComm       TimelineEntryType = "communication"
    TimelineResolution TimelineEntryType = "resolution"
)

type RootCause struct {
    Description string
    Category    RootCauseCategory
    Evidence    []string
    Owner       string
}

type RootCauseCategory string

const (
    RCCodeBug           RootCauseCategory = "code_bug"
    RCConfiguration     RootCauseCategory = "configuration"
    RCInfrastructure    RootCauseCategory = "infrastructure"
    RCCapacity          RootCauseCategory = "capacity"
    RCDependency        RootCauseCategory = "dependency"
    RCHumanError        RootCauseCategory = "process"  // Framed as process, not blame
    RCSecurityIncident  RootCauseCategory = "security"
)

type ContributingFactor struct {
    Description string
    Category    string
}

type DetectionAnalysis struct {
    HowDetected     string        // Alert, customer report, etc.
    TimeToDetect    time.Duration
    DetectionGaps   []string      // What should have detected it earlier
    Recommendations []string
}

type ResponseAnalysis struct {
    TimeToAcknowledge time.Duration
    TimeToEngage      time.Duration // Time to get right people involved
    ResponseGaps      []string
    CommunicationGaps []string
    Recommendations   []string
}

type ResolutionAnalysis struct {
    TimeToMitigate time.Duration
    TimeToResolve  time.Duration
    MitigationSteps []string
    RootCauseFix    string
    Recommendations []string
}

type ImpactMetrics struct {
    TotalDuration       time.Duration
    PartialOutageDuration time.Duration
    FullOutageDuration  time.Duration
    AffectedUsers       int64
    AffectedTransactions int64
    RevenueLoss         float64
    SLAViolations       []string
}

type ActionItem struct {
    ID          string
    Description string
    Priority    ActionPriority
    Type        ActionType
    Owner       string
    DueDate     time.Time
    Status      ActionItemStatus
    LinkedIssue string            // JIRA, GitHub issue, etc.
    CreatedAt   time.Time
    CompletedAt *time.Time
}

type ActionPriority string

const (
    ActionPriorityP0 ActionPriority = "p0" // Must complete this sprint
    ActionPriorityP1 ActionPriority = "p1" // Must complete next sprint
    ActionPriorityP2 ActionPriority = "p2" // Complete within month
)

type ActionType string

const (
    ActionBugFix      ActionType = "bug_fix"
    ActionMonitoring  ActionType = "monitoring"
    ActionRunbook     ActionType = "runbook"
    ActionProcess     ActionType = "process"
    ActionTraining    ActionType = "training"
    ActionArchitecture ActionType = "architecture"
)

type ActionItemStatus string

const (
    ActionOpen       ActionItemStatus = "open"
    ActionInProgress ActionItemStatus = "in_progress"
    ActionCompleted  ActionItemStatus = "completed"
    ActionWontFix    ActionItemStatus = "wont_fix"
)

type Lesson struct {
    Category    string
    Description string
    Actionable  bool
}

type Revision struct {
    Timestamp time.Time
    Author    string
    Changes   string
}

// PostmortemGenerator helps create postmortems from incidents
type PostmortemGenerator struct {
    postmortems      map[string]*Postmortem
    incidentManager  *IncidentManager
    templates        map[string]*PostmortemTemplate
    mu               sync.RWMutex
}

type PostmortemTemplate struct {
    ID       string
    Name     string
    Sections []TemplateSection
}

type TemplateSection struct {
    Name     string
    Prompt   string
    Required bool
}

func NewPostmortemGenerator(incidentManager *IncidentManager) *PostmortemGenerator {
    gen := &PostmortemGenerator{
        postmortems:     make(map[string]*Postmortem),
        incidentManager: incidentManager,
        templates:       make(map[string]*PostmortemTemplate),
    }

    // Register default template
    gen.templates["default"] = &PostmortemTemplate{
        ID:   "default",
        Name: "Standard Postmortem",
        Sections: []TemplateSection{
            {Name: "Summary", Prompt: "Provide a brief summary of what happened", Required: true},
            {Name: "Impact", Prompt: "Describe the customer and business impact", Required: true},
            {Name: "Timeline", Prompt: "Document the key events in chronological order", Required: true},
            {Name: "Root Causes", Prompt: "What were the underlying causes?", Required: true},
            {Name: "Detection", Prompt: "How was the incident detected? Could it have been detected earlier?", Required: true},
            {Name: "Response", Prompt: "How effective was the response?", Required: true},
            {Name: "Action Items", Prompt: "What needs to be done to prevent recurrence?", Required: true},
            {Name: "Lessons Learned", Prompt: "What did we learn from this incident?", Required: false},
        },
    }

    return gen
}

// GenerateFromIncident creates a postmortem draft from an incident
func (g *PostmortemGenerator) GenerateFromIncident(ctx context.Context, incidentID string) (*Postmortem, error) {
    g.mu.Lock()
    defer g.mu.Unlock()

    // Get incident data
    incident, err := g.getIncident(incidentID)
    if err != nil {
        return nil, err
    }

    if incident.State != StateResolved && incident.State != StatePostmortem {
        return nil, fmt.Errorf("incident must be resolved before creating postmortem")
    }

    // Generate timeline from incident events
    timeline := g.buildTimeline(incident)

    // Calculate metrics
    metrics := g.calculateMetrics(incident)

    postmortem := &Postmortem{
        ID:         generateID(),
        IncidentID: incidentID,
        Title:      fmt.Sprintf("Postmortem: %s", incident.Title),
        Status:     PMDraft,
        Authors:    incident.Responders,
        CreatedAt:  time.Now(),

        IncidentSummary: IncidentSummary{
            Description:     incident.Summary,
            CustomerImpact:  incident.CustomerImpact,
            Severity:        incident.Severity,
            Duration:        incident.TimeToResolve,
            AffectedRegions: incident.AffectedRegions,
        },

        Timeline:      timeline,
        ImpactMetrics: metrics,

        Detection: DetectionAnalysis{
            TimeToDetect: incident.TimeToDetect,
        },

        Response: ResponseAnalysis{
            TimeToAcknowledge: incident.TimeToAcknowledge,
        },

        Resolution: ResolutionAnalysis{
            TimeToMitigate: incident.TimeToMitigate,
            TimeToResolve:  incident.TimeToResolve,
        },

        ActionItems: make([]ActionItem, 0),
        RootCauses:  make([]RootCause, 0),
        Revisions:   make([]Revision, 0),
    }

    // Suggest action items based on incident analysis
    postmortem.ActionItems = g.suggestActionItems(incident, metrics)

    g.postmortems[postmortem.ID] = postmortem

    return postmortem, nil
}

func (g *PostmortemGenerator) getIncident(incidentID string) (*Incident, error) {
    // Would retrieve from incident manager
    return &Incident{
        ID:       incidentID,
        Title:    "Payment Service Outage",
        Severity: SevP1,
    }, nil
}

func (g *PostmortemGenerator) buildTimeline(incident *Incident) []TimelineEntry {
    entries := make([]TimelineEntry, 0)

    for _, event := range incident.Events {
        entry := TimelineEntry{
            Timestamp:   event.Timestamp,
            Description: event.Description,
            Actor:       event.Author,
        }

        switch event.Type {
        case EventStateChange:
            entry.Type = TimelineAction
        case EventRoleAssigned:
            entry.Type = TimelineEscalation
        case EventActionTaken:
            entry.Type = TimelineMitigation
        default:
            entry.Type = TimelineAction
        }

        entries = append(entries, entry)
    }

    // Sort by timestamp
    sort.Slice(entries, func(i, j int) bool {
        return entries[i].Timestamp.Before(entries[j].Timestamp)
    })

    return entries
}

func (g *PostmortemGenerator) calculateMetrics(incident *Incident) ImpactMetrics {
    return ImpactMetrics{
        TotalDuration: incident.TimeToResolve,
    }
}

func (g *PostmortemGenerator) suggestActionItems(incident *Incident, metrics ImpactMetrics) []ActionItem {
    items := make([]ActionItem, 0)

    // Suggest monitoring improvements if detection was slow
    if incident.TimeToDetect > 5*time.Minute {
        items = append(items, ActionItem{
            ID:          generateID(),
            Description: "Add proactive monitoring/alerting for this failure mode",
            Priority:    ActionPriorityP1,
            Type:        ActionMonitoring,
            DueDate:     time.Now().Add(14 * 24 * time.Hour),
            Status:      ActionOpen,
            CreatedAt:   time.Now(),
        })
    }

    // Suggest runbook if none exists
    items = append(items, ActionItem{
        ID:          generateID(),
        Description: "Create or update runbook for this incident type",
        Priority:    ActionPriorityP1,
        Type:        ActionRunbook,
        DueDate:     time.Now().Add(14 * 24 * time.Hour),
        Status:      ActionOpen,
        CreatedAt:   time.Now(),
    })

    return items
}

// AddRootCause adds a root cause to the postmortem
func (g *PostmortemGenerator) AddRootCause(postmortemID string, rootCause RootCause) error {
    g.mu.Lock()
    defer g.mu.Unlock()

    pm, ok := g.postmortems[postmortemID]
    if !ok {
        return fmt.Errorf("postmortem not found")
    }

    pm.RootCauses = append(pm.RootCauses, rootCause)
    pm.Revisions = append(pm.Revisions, Revision{
        Timestamp: time.Now(),
        Changes:   "Added root cause",
    })

    return nil
}

// AddActionItem adds an action item to the postmortem
func (g *PostmortemGenerator) AddActionItem(postmortemID string, item ActionItem) error {
    g.mu.Lock()
    defer g.mu.Unlock()

    pm, ok := g.postmortems[postmortemID]
    if !ok {
        return fmt.Errorf("postmortem not found")
    }

    item.ID = generateID()
    item.CreatedAt = time.Now()
    item.Status = ActionOpen

    pm.ActionItems = append(pm.ActionItems, item)

    return nil
}

// Publish publishes the postmortem
func (g *PostmortemGenerator) Publish(ctx context.Context, postmortemID, publisherID string) error {
    g.mu.Lock()
    defer g.mu.Unlock()

    pm, ok := g.postmortems[postmortemID]
    if !ok {
        return fmt.Errorf("postmortem not found")
    }

    // Validate required sections
    if len(pm.RootCauses) == 0 {
        return fmt.Errorf("at least one root cause is required")
    }
    if len(pm.ActionItems) == 0 {
        return fmt.Errorf("at least one action item is required")
    }

    now := time.Now()
    pm.Status = PMPublished
    pm.PublishedAt = &now

    pm.Revisions = append(pm.Revisions, Revision{
        Timestamp: now,
        Author:    publisherID,
        Changes:   "Published postmortem",
    })

    return nil
}

// GenerateReport generates a formatted postmortem report
func (g *PostmortemGenerator) GenerateReport(postmortemID string) (string, error) {
    g.mu.RLock()
    pm, ok := g.postmortems[postmortemID]
    g.mu.RUnlock()

    if !ok {
        return "", fmt.Errorf("postmortem not found")
    }

    var sb strings.Builder

    sb.WriteString(fmt.Sprintf("# %s\n\n", pm.Title))
    sb.WriteString(fmt.Sprintf("**Status:** %s\n", pm.Status))
    sb.WriteString(fmt.Sprintf("**Date:** %s\n", pm.CreatedAt.Format("2006-01-02")))
    sb.WriteString(fmt.Sprintf("**Authors:** %s\n\n", strings.Join(pm.Authors, ", ")))

    // Summary
    sb.WriteString("## Summary\n\n")
    sb.WriteString(pm.IncidentSummary.Description + "\n\n")

    // Impact
    sb.WriteString("## Impact\n\n")
    sb.WriteString(fmt.Sprintf("- **Severity:** P%d\n", pm.IncidentSummary.Severity))
    sb.WriteString(fmt.Sprintf("- **Duration:** %s\n", pm.IncidentSummary.Duration))
    sb.WriteString(fmt.Sprintf("- **Customer Impact:** %s\n\n", pm.IncidentSummary.CustomerImpact))

    // Timeline
    sb.WriteString("## Timeline\n\n")
    for _, entry := range pm.Timeline {
        sb.WriteString(fmt.Sprintf("- **%s** - %s (%s)\n",
            entry.Timestamp.Format("15:04:05 MST"),
            entry.Description,
            entry.Actor,
        ))
    }
    sb.WriteString("\n")

    // Root Causes
    sb.WriteString("## Root Causes\n\n")
    for i, rc := range pm.RootCauses {
        sb.WriteString(fmt.Sprintf("%d. **%s**: %s\n", i+1, rc.Category, rc.Description))
    }
    sb.WriteString("\n")

    // Action Items
    sb.WriteString("## Action Items\n\n")
    sb.WriteString("| Priority | Description | Owner | Status | Due Date |\n")
    sb.WriteString("|----------|-------------|-------|--------|----------|\n")
    for _, item := range pm.ActionItems {
        sb.WriteString(fmt.Sprintf("| %s | %s | %s | %s | %s |\n",
            item.Priority,
            item.Description,
            item.Owner,
            item.Status,
            item.DueDate.Format("2006-01-02"),
        ))
    }
    sb.WriteString("\n")

    // Lessons Learned
    if len(pm.LessonsLearned) > 0 {
        sb.WriteString("## Lessons Learned\n\n")
        for _, lesson := range pm.LessonsLearned {
            sb.WriteString(fmt.Sprintf("- %s\n", lesson.Description))
        }
        sb.WriteString("\n")
    }

    return sb.String(), nil
}
```

---

## 🏗️ Architecture

### Incident Response System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         INCIDENT RESPONSE SYSTEM                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│    ┌─────────────────────────────────────────────────────────────────┐     │
│    │                      DETECTION LAYER                            │     │
│    │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │     │
│    │  │ Prometheus  │  │  Datadog    │  │  Synthetic  │             │     │
│    │  │   Alerts    │  │   Alerts    │  │  Monitors   │             │     │
│    │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │     │
│    │         └─────────────────┴─────────────────┘                   │     │
│    │                           │                                     │     │
│    │                           ▼                                     │     │
│    │                  ┌─────────────────┐                           │     │
│    │                  │  AlertManager   │                           │     │
│    │                  │  - Dedup        │                           │     │
│    │                  │  - Group        │                           │     │
│    │                  │  - Route        │                           │     │
│    │                  └────────┬────────┘                           │     │
│    └───────────────────────────┼────────────────────────────────────┘     │
│                                │                                          │
│    ┌───────────────────────────┼────────────────────────────────────┐     │
│    │              ESCALATION & NOTIFICATION                         │     │
│    │                           ▼                                     │     │
│    │  ┌────────────────────────────────────────────────────────┐   │     │
│    │  │               EscalationEngine                         │   │     │
│    │  │  ┌────────────┐  ┌────────────┐  ┌────────────┐       │   │     │
│    │  │  │  On-Call   │  │ Escalation │  │   Policy   │       │   │     │
│    │  │  │ Schedules  │  │   Rules    │  │  Routing   │       │   │     │
│    │  │  └────────────┘  └────────────┘  └────────────┘       │   │     │
│    │  └─────────────────────────┬──────────────────────────────┘   │     │
│    │                            │                                   │     │
│    │           ┌────────────────┼────────────────┐                  │     │
│    │           ▼                ▼                ▼                  │     │
│    │   ┌────────────┐   ┌────────────┐   ┌────────────┐            │     │
│    │   │ PagerDuty  │   │   Slack    │   │   Email    │            │     │
│    │   └────────────┘   └────────────┘   └────────────┘            │     │
│    └────────────────────────────────────────────────────────────────┘     │
│                                                                             │
│    ┌────────────────────────────────────────────────────────────────┐     │
│    │                   INCIDENT MANAGEMENT                          │     │
│    │                                                                 │     │
│    │   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐       │     │
│    │   │  Incident   │───▶│   Runbook   │───▶│   Status    │       │     │
│    │   │  Manager    │    │  Executor   │    │    Page     │       │     │
│    │   │             │    │             │    │             │       │     │
│    │   │ State:      │    │ Automated   │    │ Customer    │       │     │
│    │   │ - Triggered │    │ Response    │    │ Updates     │       │     │
│    │   │ - Ack'd     │    │ Procedures  │    │             │       │     │
│    │   │ - Resolving │    │             │    │             │       │     │
│    │   │ - Resolved  │    │             │    │             │       │     │
│    │   └─────────────┘    └─────────────┘    └─────────────┘       │     │
│    └────────────────────────────────────────────────────────────────┘     │
│                                                                             │
│    ┌────────────────────────────────────────────────────────────────┐     │
│    │                      POST-INCIDENT                             │     │
│    │                                                                 │     │
│    │   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐       │     │
│    │   │ Postmortem  │───▶│  Action     │───▶│  Metrics    │       │     │
│    │   │ Generator   │    │  Tracker    │    │  Dashboard  │       │     │
│    │   └─────────────┘    └─────────────┘    └─────────────┘       │     │
│    └────────────────────────────────────────────────────────────────┘     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Incident Lifecycle State Machine

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       INCIDENT STATE MACHINE                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                              ┌─────────────┐                                │
│                              │  TRIGGERED  │                                │
│                              │             │                                │
│                              │ Alert fires │                                │
│                              │ or manual   │                                │
│                              └──────┬──────┘                                │
│                                     │                                       │
│                                     │ Acknowledge                           │
│                                     ▼                                       │
│                             ┌───────────────┐                               │
│                             │ ACKNOWLEDGED  │                               │
│                             │               │                               │
│                             │ Responder     │                               │
│                             │ engaged       │                               │
│                             └───────┬───────┘                               │
│                                     │                                       │
│                                     │ Start investigation                   │
│                                     ▼                                       │
│                            ┌────────────────┐                               │
│                            │ INVESTIGATING  │◀─────────────────┐            │
│                            │                │                  │            │
│                            │ Diagnosis in   │                  │            │
│                            │ progress       │                  │            │
│                            └───────┬────────┘                  │            │
│                                    │                           │            │
│                  ┌─────────────────┤                           │            │
│                  │                 │                           │            │
│          Root cause           Mitigation found                 │            │
│           found                    │                           │            │
│                  │                 ▼                           │            │
│                  │       ┌──────────────────┐                  │            │
│                  │       │   MITIGATING     │                  │            │
│                  │       │                  │──── Fails ───────┘            │
│                  │       │ Applying fix or  │                               │
│                  │       │ workaround       │                               │
│                  │       └────────┬─────────┘                               │
│                  │                │                                         │
│                  │                │ Mitigation applied                      │
│                  │                ▼                                         │
│                  │       ┌──────────────────┐                               │
│                  └──────▶│   MONITORING     │◀──── Issue recurs            │
│                          │                  │                               │
│                          │ Verifying fix    │                               │
│                          │ is working       │                               │
│                          └────────┬─────────┘                               │
│                                   │                                         │
│                                   │ Confirmed stable                        │
│                                   ▼                                         │
│                          ┌──────────────────┐                               │
│                          │    RESOLVED      │                               │
│                          │                  │                               │
│                          │ Service restored │                               │
│                          │ to normal        │                               │
│                          └────────┬─────────┘                               │
│                                   │                                         │
│                                   │ Complete postmortem                     │
│                                   ▼                                         │
│                          ┌──────────────────┐                               │
│                          │   POSTMORTEM     │                               │
│                          │                  │                               │
│                          │ Analysis and     │                               │
│                          │ documentation    │                               │
│                          └────────┬─────────┘                               │
│                                   │                                         │
│                                   │ Action items assigned                   │
│                                   ▼                                         │
│                          ┌──────────────────┐                               │
│                          │     CLOSED       │                               │
│                          │                  │                               │
│                          │ Complete         │                               │
│                          └──────────────────┘                               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## ⚖️ Tradeoffs

### Alerting Strategy Tradeoffs

| Approach | Pros | Cons | Best For |
|----------|------|------|----------|
| **Low Thresholds** | Catches issues early | Alert fatigue, false positives | Critical systems |
| **High Thresholds** | Fewer false positives | May miss issues | Non-critical systems |
| **Anomaly Detection** | Adapts to patterns | Complex to tune | Variable workloads |
| **Synthetic Monitoring** | Catches user-facing issues | Doesn't cover all paths | Customer-critical paths |

### Incident Roles Tradeoffs

| Model | Pros | Cons | Best For |
|-------|------|------|----------|
| **Single Responder** | Fast decisions, low overhead | Burnout, limited expertise | Small incidents |
| **Full Incident Team** | Diverse expertise, clear roles | Coordination overhead | Major incidents |
| **Rotating IC** | Develops capabilities | Inconsistent quality | Growing teams |
| **Dedicated IC** | Consistent response | Single point of failure | Mature organizations |

---

## 📝 Summary

Incident response is the practice of handling production emergencies effectively:

1. **Detection**: Monitor systems proactively with alerts that balance sensitivity and specificity. Include synthetic monitoring for user-facing paths.

2. **Escalation**: Define clear on-call schedules and escalation policies. Ensure the right people are notified through the right channels.

3. **Response**: Establish clear roles (IC, technical lead, communications, scribe). Focus on mitigation first, root cause analysis later.

4. **Communication**: Keep stakeholders informed with regular updates. Use status pages for customer communication.

5. **Automation**: Use runbooks to automate common response procedures. Include conditional logic and rollback capabilities.

6. **Learning**: Conduct blameless postmortems. Track action items to completion. Share learnings across the organization.

The key principles are:
- **Speed over perfection**: Mitigate first, investigate later
- **Clear ownership**: Everyone knows their role
- **Blameless culture**: Focus on systems, not individuals
- **Continuous improvement**: Every incident is a learning opportunity

---

## ❓ Questions to Think About

### 1. How do you balance alert sensitivity with alert fatigue?

Alert fatigue is one of the most insidious problems in operations. When on-call engineers receive too many alerts, they start ignoring them including the real ones.

**The core tension**: Too sensitive means false positives (alert fatigue). Too loose means missing real issues (delayed detection).

**Strategies for balance**:
- **Multi-signal alerting**: Require multiple signals before alerting. Error rate AND latency increase, not just one.
- **Duration requirements**: Alert only if the condition persists for a meaningful duration (5 minutes, not 1 minute).
- **Alert budgets**: Track alert volume. If a team gets more than X alerts per week, investigate and fix.
- **Tiered alerting**: Page for P1, Slack for P2, daily digest for P3.

**Reducing noise**:
- **Alert review meetings**: Regularly review recent alerts. Were they actionable? If not, tune or remove.
- **Dynamic thresholds**: Use anomaly detection rather than static thresholds where appropriate.
- **Correlation**: Group related alerts to reduce notification volume.

**Cultural aspects**:
- **Every alert must be actionable**: If the response is "wait and see," it shouldn't page.
- **On-call feedback loop**: On-call engineers flag noisy alerts for improvement.
- **Measure alert quality**: Track false positive rate, time to acknowledge, time to resolve.

### 2. What's the right level of automation in incident response?

Automation can speed response but can also cause harm if it takes wrong action. Finding the right balance is critical.

**Where automation excels**:
- **Detection**: Automated anomaly detection catches issues faster than human monitoring.
- **Notification**: Routing alerts to the right people based on rules.
- **Initial mitigation**: Safe, well-tested actions like scaling up capacity or failing over.
- **Documentation**: Automatically capturing timeline, metrics, and logs.

**Where humans are needed**:
- **Judgment calls**: Deciding between multiple mitigation options with different tradeoffs.
- **Novel situations**: Problems that don't match any runbook.
- **Communication**: Customer communication requires human judgment and empathy.
- **Approval gates**: High-risk actions like database changes or production rollbacks.

**Hybrid approach**:
- **Automated proposal, human approval**: System suggests actions, human approves execution.
- **Auto-remediation with limits**: Automatically scale up, but only up to 2x, then alert for human.
- **Runbook-guided**: Human follows runbook steps, but system tracks and assists.

**Evolution over time**: Start with manual procedures, observe patterns, automate repetitive parts, but keep humans in the loop for decisions.

### 3. How do you maintain incident response quality during rapid growth?

When a company grows from 10 to 100 to 1000 engineers, incident response must scale too.

**Knowledge challenges**:
- **Tribal knowledge loss**: As original engineers move to new teams, incident response knowledge is lost.
- **System complexity**: More services means more failure modes and more expertise needed.
- **Coordination overhead**: More teams means more coordination during cross-team incidents.

**Scaling strategies**:
- **Documentation**: Everything must be documented. Runbooks, architecture diagrams, dependency maps.
- **Training programs**: Formal on-call training, incident response drills, shadowing.
- **Standardization**: Common alerting formats, common incident management tools, common terminology.
- **Team structure**: Dedicated incident response team (SRE) or embedded reliability engineers.

**Process evolution**:
- **Severity definitions**: Clear, organization-wide definitions of P1/P2/P3/P4.
- **Escalation paths**: Well-defined escalation that works across team boundaries.
- **Cross-functional response**: Clear engagement model for legal, communications, support during major incidents.

**Metrics and accountability**:
- **Track TTD, TTA, TTR**: Time to detect, acknowledge, resolve.
- **Review action item completion**: Ensure postmortem actions actually get done.
- **Regular incident reviews**: Leadership reviews incident trends monthly/quarterly.

### 4. How do you handle incidents that span multiple services and teams?

Cross-service incidents are particularly challenging because no single team owns the problem.

**Challenges**:
- **Unclear ownership**: Which team leads the response when multiple services are involved?
- **Communication overhead**: Getting multiple teams coordinated and sharing information.
- **Different contexts**: Each team knows their service but not others'.
- **Blame dynamics**: Teams may point fingers at each other's services.

**Coordination approaches**:
- **Incident Commander model**: IC owns the incident regardless of which services are affected. IC is trained in coordination, not necessarily technical expert.
- **Service ownership matrix**: Clear definition of which team owns which service and who is on-call.
- **Shared war room**: All responders in one channel/call, not separate team conversations.

**Information sharing**:
- **Standardized status updates**: "Service X is healthy/degraded/down" format everyone understands.
- **Dependency visibility**: Tools that show service dependencies so teams understand impact chains.
- **Centralized timeline**: One place where all events and findings are recorded.

**Post-incident**:
- **Joint postmortems**: Involve all affected teams in the review.
- **Cross-team action items**: Actions may span teams; need clear ownership and tracking.
- **Dependency improvements**: Often reveals need for better circuit breakers, retries, or fallbacks.

### 5. What makes a postmortem truly blameless, and why is it important?

Blameless postmortems are widely advocated but often poorly implemented. Understanding what "blameless" really means is crucial.

**What blameless means**:
- **Focus on systems, not people**: "The deployment system allowed pushing without tests" not "Bob deployed without testing."
- **Human error is a symptom**: If someone made a mistake, ask why the system allowed that mistake.
- **No punishment for honest errors**: People who report problems or admit mistakes are not penalized.
- **Assume good intentions**: Everyone was trying to do the right thing with the information they had.

**What blameless doesn't mean**:
- **Not accountability-free**: People still have responsibilities. Repeated patterns of carelessness may indicate a performance issue.
- **Not ignoring human factors**: Understand why someone made a decision, just don't punish them for it.
- **Not hiding incidents**: Blameless culture should increase transparency, not decrease it.

**Why it matters**:
- **Psychological safety**: People report problems early instead of hiding them.
- **Complete information**: People share honestly what happened, enabling better analysis.
- **Learning culture**: Organization actually learns and improves from incidents.
- **Retention**: Engineers don't fear being scapegoated.

**Implementation**:
- **Language review**: Remove blame language from postmortem templates.
- **Leadership modeling**: Leaders demonstrate blameless behavior in reviews.
- **Training**: Train people on blameless techniques (asking "what" not "who").
- **Positive reinforcement**: Celebrate thorough postmortems and transparency.

### 6. How do you prioritize and track postmortem action items?

Action items are the output of postmortems, but many organizations fail to complete them, reducing postmortem value.

**Prioritization framework**:
- **Impact**: How much would this prevent/reduce future incidents?
- **Effort**: How much work is required?
- **Risk of recurrence**: How likely is this failure mode to happen again?
- **Dependencies**: Does this block other work?

**Action item categories**:
- **P0 (Must do now)**: Fix that prevents imminent recurrence. Complete this sprint.
- **P1 (Must do soon)**: Significant risk reduction. Complete next sprint.
- **P2 (Should do)**: Moderate improvement. Complete within month.
- **P3 (Nice to have)**: Minor improvement. Backlog.

**Tracking mechanisms**:
- **Dedicated tracking system**: JIRA project, GitHub issues, or specialized tool.
- **Owner assignment**: Every action item has a specific owner, not a team.
- **Due dates**: Every item has a target date.
- **Review cadence**: Weekly review of open items, escalation if overdue.

**Common failures**:
- **Too many items**: Postmortem lists 20 items, none get done. Better: 3-5 focused items.
- **Vague items**: "Improve monitoring" vs. "Add alert for error rate > 5% on payment service."
- **No owner**: "Engineering team should..." doesn't work. Specific person needed.
- **No follow-through**: Items created but never reviewed for completion.

### 7. How do you practice incident response before real incidents occur?

You don't want the first time your team handles a major incident to be a real one with customers affected.

**Practice methods**:
- **Tabletop exercises**: Walk through scenarios verbally. "Database is down, what do you do first?"
- **Game days**: Simulate incidents in staging or limited production. Actually execute response procedures.
- **Chaos engineering**: Inject real failures and observe how systems and teams respond.
- **On-call shadowing**: New on-call engineers shadow experienced ones before going solo.

**What to practice**:
- **Technical response**: Can you actually execute runbook steps? Do tools work?
- **Communication**: Do escalation paths work? Can you reach the right people?
- **Coordination**: Can multiple teams work together effectively?
- **Documentation**: Can you capture timeline accurately during chaos?

**Designing exercises**:
- **Start simple**: First exercises should be straightforward. Build complexity over time.
- **Include surprises**: Real incidents have unexpected twists. Simulate that.
- **Time pressure**: Practice under realistic time constraints.
- **Debrief thoroughly**: After exercise, discuss what worked and what didn't.

**Frequency**: Major exercises quarterly, smaller drills monthly, on-call training for every new rotation.

### 8. How do you handle incidents during low-staffing periods (nights, weekends, holidays)?

Incidents don't respect business hours, but 24/7 coverage is expensive and exhausting.

**Coverage models**:
- **Follow-the-sun**: Teams in different time zones cover their business hours. Works for global companies.
- **On-call rotation**: Engineers rotate being available outside business hours. Most common.
- **Dedicated NOC**: Network Operations Center staffed 24/7. Expensive, used for critical systems.
- **Managed services**: Third-party monitoring and initial response. Use for lower-tier issues.

**On-call sustainability**:
- **Reasonable frequency**: No more than 1 week in 4-6 on primary on-call.
- **Compensation**: On-call should be compensated (extra pay, time off, etc.).
- **Interruption limits**: If on-call is paged frequently, that's a reliability problem to fix.
- **Escalation**: Clear path to wake up additional people if needed.

**Reducing off-hours impact**:
- **Automated remediation**: Systems that can self-heal reduce human intervention needed.
- **Severity-based response**: P3/P4 issues wait until business hours. Only P1/P2 page.
- **Feature flags**: Ability to disable problematic features without deploying.
- **Deployment freezes**: Avoid deploying Friday afternoon. Problems discovered Monday are much cheaper.

### 9. How do you communicate during incidents without creating panic or confusion?

Communication during incidents is as important as technical response, but it's easy to do poorly.

**Internal communication**:
- **Single source of truth**: One channel (Slack, war room) where authoritative updates go.
- **Regular cadence**: Status updates every 15-30 minutes, even if "still investigating."
- **Clear ownership**: One person (communications lead or IC) responsible for updates.
- **Separate channels**: Executive updates in one place, technical discussion in another.

**External communication**:
- **Acknowledge quickly**: "We're aware of an issue affecting X" buys goodwill.
- **Update regularly**: Even "We're still working on it" is better than silence.
- **Be honest**: Don't minimize. Don't speculate. State what you know.
- **Provide ETA cautiously**: Only if you're confident. "We expect resolution within 2 hours" is risky.

**Status page best practices**:
- **Real-time updates**: Update status page as soon as you know something.
- **Component-level status**: Show which specific services are affected.
- **Scheduled maintenance**: Use status page for planned work too.
- **Post-incident updates**: Keep customers informed until full resolution.

**What not to do**:
- **Don't blame**: "A vendor caused this issue" looks bad even if true.
- **Don't overpromise**: Saying "fixed" when monitoring still shows issues destroys trust.
- **Don't go dark**: Silence during a visible incident is worse than bad news.

### 10. How do you measure and improve incident response over time?

Improving incident response requires measuring current performance and tracking progress.

**Key metrics**:
- **MTTD (Mean Time to Detect)**: How quickly do we know about problems?
- **MTTA (Mean Time to Acknowledge)**: How quickly does a human engage?
- **MTTR (Mean Time to Resolve)**: How quickly is service restored?
- **Incident frequency**: How many incidents per week/month?
- **Severity distribution**: Are we having fewer P1s over time?

**Quality metrics**:
- **Customer reports**: What percentage of incidents are detected by customers vs. monitoring?
- **False positive rate**: What percentage of alerts are not real issues?
- **Postmortem completion**: What percentage of incidents have completed postmortems?
- **Action item completion**: What percentage of postmortem actions are completed on time?

**Improvement approaches**:
- **Incident reviews**: Regular (weekly/monthly) review of recent incidents with engineering leadership.
- **Trend analysis**: Look for patterns same service repeatedly? Same time of day? Same team?
- **Action item themes**: Are similar actions being created repeatedly? That's a systemic issue.
- **Benchmarking**: Compare metrics to industry standards or peer companies.

**Cultural indicators**:
- **Postmortem quality**: Are postmortems superficial or genuinely analytical?
- **Action follow-through**: Do actions actually get completed?
- **Learning spread**: Do learnings from one incident prevent similar incidents elsewhere?
- **Psychological safety**: Are people comfortable reporting problems and admitting mistakes?
