package ro.damaris.menubuilder.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MenuNodeViewDto {
    private Long id;
    private String type;
    private String name;
    private Map<String, Object> details = new LinkedHashMap<>();
    private List<MenuNodeViewDto> children = new ArrayList<>();
}
