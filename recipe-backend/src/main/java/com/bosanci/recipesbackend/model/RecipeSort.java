package com.bosanci.recipesbackend.model;

import org.springframework.data.domain.Sort;

public enum RecipeSort {
    NEWEST(Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))),
    NAME(Sort.by(Sort.Order.asc("name"), Sort.Order.asc("id"))),
    FASTEST(Sort.by(Sort.Order.asc("preparationTimeMinutes"), Sort.Order.asc("id")));

    private final Sort sort;

    RecipeSort(Sort sort) {
        this.sort = sort;
    }

    public Sort sort() {
        return sort;
    }
}
