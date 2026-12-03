package com.aurelia.hotelmanager.mapper;

import com.aurelia.hotelmanager.dto.response.AmenityResponse;
import com.aurelia.hotelmanager.model.Amenity;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface AmenityMapper {

    @Mapping(target = "groupId", source = "amenity.group.id")
    @Mapping(target = "groupName", source = "amenity.group.name")
    @Mapping(target = "roomTypeCount", source = "roomTypeCount")
    AmenityResponse toResponse(Amenity amenity, long roomTypeCount);
}
