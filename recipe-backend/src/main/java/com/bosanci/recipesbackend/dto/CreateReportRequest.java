package com.bosanci.recipesbackend.dto;

import com.bosanci.recipesbackend.model.ReportTargetType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CreateReportRequest {

    @NotNull(message = "Tip sadržaja je obavezan.")
    private ReportTargetType targetType;

    @NotNull(message = "Sadržaj koji se prijavljuje je obavezan.")
    @Positive(message = "Neispravan sadržaj za prijavu.")
    private Long targetId;

    @NotBlank(message = "Razlog prijave je obavezan.")
    @Size(min = 10, max = 1000, message = "Razlog prijave mora imati između 10 i 1000 karaktera.")
    private String reason;
}
