package com.bosanci.recipesbackend.model;

import java.util.List;
import java.util.Set;

public final class PreparationMethods {

    public static final List<String> ALL = List.of(
            "Kuvanje",
            "Pečenje",
            "Prženje",
            "Dinstanje",
            "Grilovanje",
            "Pohovanje",
            "Kuvanje na pari",
            "Bez termičke obrade",
            "Ostalo"
    );

    public static final Set<String> WITHOUT_REQUIRED_DURATION = Set.of("Bez termičke obrade", "Ostalo");

    private PreparationMethods() {
    }
}