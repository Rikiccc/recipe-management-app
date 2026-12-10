package com.bosanci.recipesbackend.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "ingredients")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Ingredient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private IngredientCategory category;

    /** Default measure unit (g, ml, kom...). */
    @Column(name = "default_unit", nullable = false)
    private String defaultUnit;

    /** Generic ingredients are false, branded ones are true. */
    @Column(nullable = false)
    private boolean branded;
}