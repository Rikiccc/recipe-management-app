package com.bosanci.recipesbackend.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "comment_photos")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CommentPhoto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "comment_id", nullable = false)
    private Comment comment;

    @Column(name = "photo_url", nullable = false, length = 500)
    private String url;

    @Column(nullable = false)
    private int position;
}
