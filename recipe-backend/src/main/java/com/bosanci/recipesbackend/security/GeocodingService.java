package com.bosanci.recipesbackend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class GeocodingService {

    private static final Logger log = LoggerFactory.getLogger(GeocodingService.class);
    private static final String NOMINATIM_URL = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=";
    private static final Pattern LAT_PATTERN = Pattern.compile("\"lat\"\\s*:\\s*\"(-?\\d+(?:\\.\\d+)?)\"");
    private static final Pattern LON_PATTERN = Pattern.compile("\"lon\"\\s*:\\s*\"(-?\\d+(?:\\.\\d+)?)\"");

    public record Coordinates(double latitude, double longitude) {}

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    private final Map<String, Optional<Coordinates>> cache = new ConcurrentHashMap<>();

    public Optional<Coordinates> geocodeLocation(String country, String region, String city) {
        List<String> parts = new ArrayList<>();
        if (city != null && !city.isBlank()) {
            parts.add(city.trim());
        }
        if (region != null && !region.isBlank()) {
            parts.add(region.trim());
        }
        if (country != null && !country.isBlank()) {
            parts.add(country.trim());
        }
        if (parts.isEmpty()) {
            return Optional.empty();
        }
        return geocode(String.join(", ", parts));
    }

    public Optional<Coordinates> geocode(String query) {
        if (query == null || query.isBlank()) {
            return Optional.empty();
        }
        String normalized = query.trim().toLowerCase();
        return cache.computeIfAbsent(normalized, key -> fetchFromNominatim(query.trim()));
    }

    private Optional<Coordinates> fetchFromNominatim(String query) {
        try {
            String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(NOMINATIM_URL + encoded))
                    .timeout(Duration.ofSeconds(5))
                    .header("User-Agent", "RecipesApp-StudentProject/1.0")
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200 || response.body() == null) {
                log.warn("Nominatim vratio status {} za upit '{}'", response.statusCode(), query);
                return Optional.empty();
            }

            Matcher latMatcher = LAT_PATTERN.matcher(response.body());
            Matcher lonMatcher = LON_PATTERN.matcher(response.body());
            if (latMatcher.find() && lonMatcher.find()) {
                double lat = Double.parseDouble(latMatcher.group(1));
                double lon = Double.parseDouble(lonMatcher.group(1));
                return Optional.of(new Coordinates(lat, lon));
            }
        } catch (Exception ex) {
            log.warn("Geokodiranje nije uspelo za '{}': {}", query, ex.getMessage());
        }
        return Optional.empty();
    }
}