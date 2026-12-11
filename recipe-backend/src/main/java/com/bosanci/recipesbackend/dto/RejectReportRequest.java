package com.bosanci.recipesbackend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RejectReportRequest {

    @NotBlank(message = "Razlog odbijanja je obavezan.")
    @Size(min = 5, max = 500, message = "Razlog odbijanja mora imati između 5 i 500 karaktera.")
    private String reason;
}
