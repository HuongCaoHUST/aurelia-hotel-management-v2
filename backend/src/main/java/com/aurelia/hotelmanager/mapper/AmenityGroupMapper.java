package com.aurelia.hotelmanager.mapper;

import com.aurelia.hotelmanager.dto.response.AmenityGroupResponse;
import com.aurelia.hotelmanager.model.AmenityGroup;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface AmenityGroupMapper {

    @Mapping(target = "amenityCount",
            expression = "java(group.getAmenities().size())")
    AmenityGroupResponse toResponse(AmenityGroup group);
}
