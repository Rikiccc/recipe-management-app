package com.bosanci.recipesbackend.model;

import java.util.EnumSet;
import java.util.Set;

public enum ReportScope {
    ACTIVE(EnumSet.of(ReportStatus.NEW)),
    PROCESSED(EnumSet.of(ReportStatus.ACCEPTED, ReportStatus.REJECTED)),
    WITHDRAWN(EnumSet.of(ReportStatus.WITHDRAWN)),
    ALL(EnumSet.allOf(ReportStatus.class));

    private final Set<ReportStatus> statuses;

    ReportScope(Set<ReportStatus> statuses) {
        this.statuses = statuses;
    }

    public Set<ReportStatus> statuses() {
        return statuses;
    }
}
