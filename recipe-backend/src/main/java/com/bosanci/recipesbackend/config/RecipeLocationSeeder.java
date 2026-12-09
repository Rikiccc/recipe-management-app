package com.bosanci.recipesbackend.config;

import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.Role;
import com.bosanci.recipesbackend.model.User;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import com.bosanci.recipesbackend.service.GeocodingService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class RecipeLocationSeeder {

    private static final Logger log = LoggerFactory.getLogger(RecipeLocationSeeder.class);

    private record SeedLocation(String country, String region, String city, double lat, double lon) {}

    private static final Map<String, SeedLocation> RECIPE_LOCATIONS = Map.of(
            "Palačinke sa džemom", new SeedLocation("Srbija", "Vojvodina", "Novi Sad", 45.2671, 19.8335),
            "Domaća pileća supa", new SeedLocation("Srbija", "Šumadija", "Kragujevac", 44.0128, 20.9114),
            "Rižoto sa pečurkama", new SeedLocation("Italija", "Lombardija", "Milano", 45.4642, 9.1900),
            "Posni pasulj", new SeedLocation("Srbija", "Južna Srbija", "Niš", 43.3209, 21.8958),
            "Tuna sa grilovanim povrćem", new SeedLocation("Hrvatska", "Dalmacija", "Split", 43.5081, 16.4402),
            "Veganski burger od leblebija", new SeedLocation("SAD", "Kalifornija", "Los Anđeles", 34.0522, -118.2437),
            "Pica margarita", new SeedLocation("Italija", "Kampanija", "Napulj", 40.8518, 14.2681),
            "Čokoladna torta", new SeedLocation("Austrija", "Beč", "Beč", 48.2082, 16.3738),
            "Grčka salata", new SeedLocation("Grčka", "Atika", "Atina", 37.9838, 23.7275),
            "Sendvič sa piletinom", new SeedLocation("Francuska", "Il de Frans", "Pariz", 48.8566, 2.3522)
    );

    private static final Map<String, double[]> KNOWN_REGIONS = Map.of(
            "vojvodina", new double[]{45.2671, 19.8335},
            "dalmacija", new double[]{43.5081, 16.4402},
            "beograd", new double[]{44.8125, 20.4612},
            "srbija", new double[]{44.0165, 21.0059}
    );

    private final RecipeRepository recipeRepository;
    private final UserRepository userRepository;
    private final GeocodingService geocodingService;

    @Transactional
    public void assignMissingLocations() {
        List<User> users = userRepository.findAll();
        boolean usersUpdated = false;
        for (User user : users) {
            if (user.getRole() == Role.ADMIN && (user.getRegion() == null || user.getRegion().isBlank())) {
                user.setRegion("Beograd");
            }
            if (user.getRegion() != null && !user.getRegion().isBlank()
                    && (user.getRegionLatitude() == null || user.getRegionLongitude() == null)) {
                double[] known = KNOWN_REGIONS.get(user.getRegion().trim().toLowerCase());
                if (known != null) {
                    user.setRegionLatitude(known[0]);
                    user.setRegionLongitude(known[1]);
                    usersUpdated = true;
                } else {
                    geocodingService.geocode(user.getRegion()).ifPresent(coords -> {
                        user.setRegionLatitude(coords.latitude());
                        user.setRegionLongitude(coords.longitude());
                    });
                    usersUpdated = true;
                }
            }
        }
        if (usersUpdated) {
            userRepository.saveAll(users);
        }

        List<Recipe> recipes = recipeRepository.findAll();
        boolean recipesUpdated = false;
        for (Recipe recipe : recipes) {
            if (recipe.getOriginLatitude() != null && recipe.getOriginLongitude() != null) {
                continue;
            }
            SeedLocation seed = RECIPE_LOCATIONS.get(recipe.getName());
            if (seed != null) {
                recipe.setOriginCountry(seed.country());
                recipe.setOriginRegion(seed.region());
                recipe.setOriginCity(seed.city());
                recipe.setOriginLatitude(seed.lat());
                recipe.setOriginLongitude(seed.lon());
                recipesUpdated = true;
            } else if (recipe.getOriginCountry() != null || recipe.getOriginRegion() != null || recipe.getOriginCity() != null) {
                geocodingService.geocodeLocation(
                        recipe.getOriginCountry(),
                        recipe.getOriginRegion(),
                        recipe.getOriginCity()
                ).ifPresent(coords -> {
                    recipe.setOriginLatitude(coords.latitude());
                    recipe.setOriginLongitude(coords.longitude());
                });
                recipesUpdated = true;
            }
        }
        if (recipesUpdated) {
            recipeRepository.saveAll(recipes);
            log.info("Popunjene koordinate porekla za test recepte na mapi.");
        }
    }
}