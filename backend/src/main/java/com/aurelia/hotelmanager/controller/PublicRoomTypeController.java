package com.aurelia.hotelmanager.controller;

import com.aurelia.hotelmanager.dto.response.PublicRoomTypeResponse;
import com.aurelia.hotelmanager.service.RoomTypeService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/public/room-types")
@RequiredArgsConstructor
public class PublicRoomTypeController {

    private final RoomTypeService roomTypeService;

    @GetMapping
    public List<PublicRoomTypeResponse> list() {
        return roomTypeService.listPublic();
    }
}
