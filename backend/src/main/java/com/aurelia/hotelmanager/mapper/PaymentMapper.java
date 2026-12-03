package com.aurelia.hotelmanager.mapper;

import com.aurelia.hotelmanager.dto.response.PaymentResponse;
import com.aurelia.hotelmanager.model.Payment;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface PaymentMapper {

    @Mapping(target = "reservationId", source = "reservation.id")
    @Mapping(target = "reservationCode", source = "reservation.reservationCode")
    @Mapping(target = "guestId", source = "reservation.guest.id")
    @Mapping(target = "guestName",
            expression = "java((payment.getReservation().getGuest().getFirstName() + \" \" + payment.getReservation().getGuest().getLastName()).trim())")
    PaymentResponse toResponse(Payment payment);
}
