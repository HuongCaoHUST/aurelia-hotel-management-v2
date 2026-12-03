package com.aurelia.hotelmanager.mapper;

import com.aurelia.hotelmanager.dto.response.GuestResponse;
import com.aurelia.hotelmanager.model.Guest;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface GuestMapper {

    @Mapping(target = "fullName",
            expression = "java((guest.getFirstName() + \" \" + guest.getLastName()).trim())")
    @Mapping(target = "reservationCount", source = "reservationCount")
    GuestResponse toResponse(Guest guest, long reservationCount);
}
