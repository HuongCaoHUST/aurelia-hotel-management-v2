package com.aurelia.hotelmanager.service;

import com.aurelia.hotelmanager.model.Amenity;
import com.aurelia.hotelmanager.model.AmenityGroup;
import com.aurelia.hotelmanager.model.AmenityStatus;
import com.aurelia.hotelmanager.repository.AmenityGroupRepository;
import com.aurelia.hotelmanager.repository.AmenityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AmenitySeedService {

    private static final List<GroupSeed> DEFAULT_GROUPS = List.of(
            new GroupSeed("Room comfort", "Comfort and in-room essentials", List.of(
                    new AmenitySeed("WiFi", "wifi"),
                    new AmenitySeed("Air conditioning", "ac"),
                    new AmenitySeed("Smart TV", "tv"),
                    new AmenitySeed("Work desk", "desk"),
                    new AmenitySeed("In-room safe", "safe"))),
            new GroupSeed("Bathroom", "Bathroom amenities and personal care", List.of(
                    new AmenitySeed("Hair dryer", "dryer"),
                    new AmenitySeed("Bathrobe", "bathrobe"),
                    new AmenitySeed("Toiletries", "toiletries"),
                    new AmenitySeed("Bathtub", "bathtub"))),
            new GroupSeed("Food & drink", "Dining and refreshments", List.of(
                    new AmenitySeed("Breakfast", "breakfast"),
                    new AmenitySeed("Minibar", "minibar"),
                    new AmenitySeed("Coffee & tea", "coffee"),
                    new AmenitySeed("Room service", "service"))),
            new GroupSeed("Services", "Guest services and transport", List.of(
                    new AmenitySeed("Airport shuttle", "shuttle"),
                    new AmenitySeed("Laundry", "laundry"),
                    new AmenitySeed("Parking", "parking"),
                    new AmenitySeed("Concierge", "concierge"))),
            new GroupSeed("Wellness & leisure", "Relaxation and recreation", List.of(
                    new AmenitySeed("Outdoor pool", "pool"),
                    new AmenitySeed("Fitness center", "gym"),
                    new AmenitySeed("Spa", "spa"),
                    new AmenitySeed("Beach access", "beach"))));

    private final AmenityGroupRepository amenityGroupRepository;
    private final AmenityRepository amenityRepository;

    @Transactional
    public void seedIfEmpty() {
        if (amenityGroupRepository.count() == 0 && amenityRepository.count() == 0) {
            seedDefaults();
        }
    }

    @Transactional
    public int seedDefaults() {
        int created = 0;
        for (GroupSeed groupSeed : DEFAULT_GROUPS) {
            AmenityGroup group = amenityGroupRepository.findByNameIgnoreCase(groupSeed.name())
                    .orElseGet(() -> amenityGroupRepository.save(AmenityGroup.builder()
                            .name(groupSeed.name())
                            .description(groupSeed.description())
                            .active(true)
                            .build()));
            for (AmenitySeed amenitySeed : groupSeed.amenities()) {
                if (!amenityRepository.existsByNameIgnoreCaseAndGroupId(amenitySeed.name(), group.getId())) {
                    amenityRepository.save(Amenity.builder()
                            .name(amenitySeed.name())
                            .icon(amenitySeed.icon())
                            .status(Boolean.TRUE.equals(group.getActive())
                                    ? AmenityStatus.ACTIVE
                                    : AmenityStatus.INACTIVE)
                            .group(group)
                            .build());
                    created++;
                }
            }
        }
        return created;
    }

    private record GroupSeed(String name, String description, List<AmenitySeed> amenities) {
    }

    private record AmenitySeed(String name, String icon) {
    }
}
