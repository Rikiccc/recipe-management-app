package com.bosanci.recipesbackend.model;

import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "preparation_steps")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PreparationStep {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipe_id", nullable = false)
    private Recipe recipe;

    @Column(name = "step_number", nullable = false)
    private int stepNumber;

    private String title;

    @Column(nullable = false, length = 2000)
    private String description;

    @Column(name = "preparation_method")
    private String preparationMethod;

    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    /** Relative paths of the step photographs (i.e. /uploads/steps/step-5-....jpg), in display order. */
    @ElementCollection
    @CollectionTable(name = "preparation_step_photos", joinColumns = @JoinColumn(name = "step_id"))
    @OrderColumn(name = "position")
    @Column(name = "photo_url", nullable = false, length = 500)
    @Builder.Default
    private List<String> photoUrls = new ArrayList<>();
}