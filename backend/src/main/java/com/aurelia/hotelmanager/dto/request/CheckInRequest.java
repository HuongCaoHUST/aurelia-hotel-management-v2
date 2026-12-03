package com.aurelia.hotelmanager.dto.request;

import jakarta.validation.Valid;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class CheckInRequest {

    @Valid
    private List<RoomAssignmentRequest> rooms = new ArrayList<>();
}
